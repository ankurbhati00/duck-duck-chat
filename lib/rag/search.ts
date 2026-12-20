import "server-only"

import { cosineSimilarity } from "ai"
import { eq } from "drizzle-orm"

import { db } from "@/lib/db"
import { chunks, documents } from "@/lib/db/schema"
import { embedQuestion } from "@/lib/rag/embed"
import type { DocKind, Tier } from "@/lib/types"

/**
 * How close in meaning a passage must be to the question to count as a match.
 * Scores are cosine similarity: 1 means the same meaning, around 0 means unrelated.
 * Below this, a passage is ignored and the question gets a normal answer.
 * Measured with the default embedding model: questions about a stored resume
 * ("What is my notice period?", "What are my technical skills?") scored 0.19
 * to 0.24 against it, a question about a contract 0.45, and unrelated
 * questions ("What is the capital of France?") 0.005 to 0.05.
 * The cut-off sits between them, on the low side: a weak match that slips
 * through does little harm, because the model is told to ignore passages
 * that don't help, and only passages it cites are shown as sources.
 * Override with MIN_RELEVANCE in .env.local.
 */
const MIN_RELEVANCE = Number(process.env.MIN_RELEVANCE ?? 0.15)

/** The most passages sent with one question. */
const TOP_K = 6

export type Passage = {
  documentId: string
  documentName: string
  kind: DocKind
  page: number | null
  content: string
  /** Similarity to the question, from the cosine above. */
  score: number
}

/**
 * Step 4, when a question arrives: find the stored passages closest in meaning to it.
 *
 * Every file the person has stored is searched, and nobody else's:
 * - Files attached anywhere in the current chat always count, so "summarize
 *   this" works, and so do follow-ups like "what about my education?",
 *   which don't name the file and score low on their own.
 * - Other files count only for passages scoring at least MIN_RELEVANCE.
 *
 * Returns an empty list when nothing is stored or nothing matches.
 */
export async function findRelevantPassages({
  question,
  chatFileIds,
  user,
  beforeEmbedding,
}: {
  question: string
  /** Files attached anywhere in the current chat. */
  chatFileIds: string[]
  /** Whose files to search. */
  user: { id: string; tier: Tier }
  /** Called just before the question is sent off to be embedded, to count the request. */
  beforeEmbedding: () => Promise<void>
}): Promise<Passage[]> {
  const rows = await db
    .select({
      documentId: chunks.documentId,
      documentName: documents.name,
      kind: documents.kind,
      page: chunks.page,
      content: chunks.content,
      embedding: chunks.embedding,
    })
    .from(chunks)
    .innerJoin(documents, eq(chunks.documentId, documents.id))
    .where(eq(documents.userId, user.id))

  // Nothing stored yet: no need to embed the question.
  if (rows.length === 0) return []

  await beforeEmbedding()
  const questionEmbedding = await embedQuestion(question)

  const ranked = rows
    // Embeddings from a different model have a different length and can't be compared.
    .filter((row) => row.embedding.length === questionEmbedding.length)
    .map(({ embedding, ...row }) => ({ ...row, score: cosineSimilarity(questionEmbedding, embedding) }))
    .sort((a, b) => b.score - a.score)

  const inChat = new Set(chatFileIds)
  const matches = ranked.filter((p) => inChat.has(p.documentId) || p.score >= MIN_RELEVANCE)

  // A file uploaded twice has identical passages. Keep one of each, so the
  // copies don't take up the places of other passages.
  const used: Passage[] = []
  const seen = new Set<string>()
  for (const passage of matches) {
    if (used.length === TOP_K) break
    if (seen.has(passage.content)) continue
    seen.add(passage.content)
    used.push(passage)
  }

  console.log(
    `[search] ${ranked.length} passages checked, best score ${ranked[0]?.score.toFixed(3) ?? "n/a"},` +
      ` ${used.length} used (minimum ${MIN_RELEVANCE}; ${inChat.size} files from this chat always count)`
  )
  return used
}
