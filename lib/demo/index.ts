import "server-only"

import { createHash } from "node:crypto"

import { and, eq, lt, notInArray } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"

import { clientIp } from "@/lib/auth/ip"
import { db } from "@/lib/db"
import { chunks, documents, users } from "@/lib/db/schema"
import { SAMPLES, type Sample } from "@/lib/demo/samples"
import { allowDemoSession, chargeRequests, GUEST_LIFETIME_HOURS } from "@/lib/limits"
import { splitIntoChunks } from "@/lib/rag/chunk"
import { EMBEDDING_MODEL, embeddingRequestCount, embedTexts } from "@/lib/rag/embed"

/**
 * When embedding the samples last failed, demos skip them until this time, so
 * nobody waits on a struggling embedding model just to open the demo.
 */
let samplesUnavailableUntil = 0

/** Owns the embedded copies of the samples that guests get copies of. Has no email or password, so nobody can sign in as it. */
const TEMPLATE_OWNER_ID = "sample-owner"

/** What gets embedded for a sample: its own passages, or its pages split the way uploads are. */
function passagesOf(sample: Sample) {
  return sample.passages ?? sample.pages.flatMap((p) => splitIntoChunks(p.text).map((content) => ({ page: p.page, content })))
}

/** A sample's stored id. It changes with the sample's passages or the embedding model, so either change leads to a fresh copy. */
function templateId(sample: Sample) {
  const content = passagesOf(sample).map((p) => p.content).join("\n")
  return `sample-${createHash("sha256").update(`${EMBEDDING_MODEL}\n${sample.name}\n${content}`).digest("hex").slice(0, 16)}`
}

/** The text kept for previews, as an upload stores it: page by page. */
function storedText(sample: Sample) {
  return sample.pages.map((p) => (p.page ? `Page ${p.page}\n\n${p.text}` : p.text)).join("\n\n")
}

/** Embeds the given samples in one go and stores them under TEMPLATE_OWNER_ID, replacing outdated copies. */
async function prepareTemplates(missing: Sample[]) {
  const passages = missing.flatMap((sample) => passagesOf(sample).map((p) => ({ ...p, documentId: templateId(sample) })))
  await chargeRequests({ id: TEMPLATE_OWNER_ID, tier: "guest" }, embeddingRequestCount(passages.length))
  // Quick or not at all: a guest is waiting for the demo to open.
  const embeddings = await embedTexts(
    passages.map((p) => p.content),
    { abortSignal: AbortSignal.timeout(10_000), maxRetries: 0 }
  )

  await db.transaction(async (tx) => {
    await tx.insert(users).values({ id: TEMPLATE_OWNER_ID, name: "Sample owner" }).onConflictDoNothing()
    // Copies of samples that changed (or were removed) are no longer needed.
    await tx
      .delete(documents)
      .where(and(eq(documents.userId, TEMPLATE_OWNER_ID), notInArray(documents.id, SAMPLES.map(templateId))))
    for (const sample of missing) {
      await tx.insert(documents).values({
        id: templateId(sample),
        userId: TEMPLATE_OWNER_ID,
        name: sample.name,
        kind: sample.kind,
        size: sample.size,
        pageCount: sample.pageCount,
        text: storedText(sample),
        sourceUrl: sample.sourceUrl,
      })
    }
    await tx.insert(chunks).values(passages.map((p, i) => ({ ...p, embedding: embeddings[i] })))
  })
}

/**
 * The ids of the samples' embedded copies that are ready, in SAMPLES order.
 * Embeds any that are missing first. If that fails, returns the ones that
 * are ready (maybe none), and the demo opens without the rest.
 */
async function readyTemplateIds(): Promise<string[]> {
  const stored = await db.select({ id: documents.id }).from(documents).where(eq(documents.userId, TEMPLATE_OWNER_ID))
  const ready = new Set(stored.map((d) => d.id))
  const missing = SAMPLES.filter((sample) => !ready.has(templateId(sample)))

  if (missing.length > 0 && Date.now() >= samplesUnavailableUntil) {
    try {
      await prepareTemplates(missing)
      for (const sample of missing) ready.add(templateId(sample))
    } catch (error) {
      samplesUnavailableUntil = Date.now() + 5 * 60 * 1000
      console.error("Couldn't prepare the demo's sample files; demos start without them for 5 minutes:", error)
    }
  }
  return SAMPLES.map(templateId).filter((id) => ready.has(id))
}

/** Gives a guest their own copy of every ready sample: copied rows, no new embedding requests. */
async function copySamplesTo(userId: string) {
  const ids = await readyTemplateIds()
  const now = Date.now()

  for (const [index, templateDocId] of ids.entries()) {
    const [template] = await db.select().from(documents).where(eq(documents.id, templateDocId))
    if (!template) continue
    const passages = await db
      .select({ page: chunks.page, content: chunks.content, embedding: chunks.embedding })
      .from(chunks)
      .where(eq(chunks.documentId, templateDocId))

    const id = uuidv4()
    await db.transaction(async (tx) => {
      // A second apart, oldest first, so the files list in SAMPLES order.
      const createdAt = new Date(now - (ids.length - index) * 1000)
      await tx.insert(documents).values({ ...template, id, userId, createdAt })
      await tx.insert(chunks).values(passages.map((p) => ({ ...p, documentId: id })))
    })
  }
}

/** Deletes guests past their lifetime. Their documents and passages go with them. */
async function deleteExpiredGuests() {
  const cutoff = new Date(Date.now() - GUEST_LIFETIME_HOURS * 60 * 60 * 1000)
  await db.delete(users).where(and(eq(users.role, "guest"), lt(users.createdAt, cutoff)))
}

/**
 * Creates a temporary demo account for one visitor, after checking the
 * per-network and whole-demo limits (throws LimitError past them).
 * Called by the demo sign-in provider in auth.ts, never with input from the browser.
 */
export async function createGuest() {
  await allowDemoSession(await clientIp())
  await deleteExpiredGuests()

  const [guest] = await db.insert(users).values({ name: "Guest", role: "guest" }).returning({ id: users.id, name: users.name })
  await copySamplesTo(guest.id)
  return guest
}
