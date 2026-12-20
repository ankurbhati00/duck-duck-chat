import { asc, count, eq } from "drizzle-orm"
import { validate as isUuid, v4 as uuidv4 } from "uuid"

import { requireUser, type CurrentUser } from "@/lib/auth/current-user"
import { db } from "@/lib/db"
import { chunks, documents } from "@/lib/db/schema"
import { kindOf, MAX_FILE_BYTES } from "@/lib/files"
import { chargeRequests, chargeUpload, checkPages, LimitError } from "@/lib/limits"
import { splitIntoChunks } from "@/lib/rag/chunk"
import { embeddingRequestCount, embedTexts } from "@/lib/rag/embed"
import { extractText, UploadError } from "@/lib/rag/extract"
import { describeOpenRouterError, hasApiKey, MISSING_KEY_MESSAGE } from "@/lib/rag/openrouter"
import type { SavedDocument } from "@/lib/types"

/** Word and text files have no pages; this many characters count as one for the page limit. */
const CHARS_PER_PAGE = 3000

/** GET /api/documents: the signed-in person's stored files, oldest first. */
export async function GET() {
  const user = await requireUser()
  if (user instanceof Response) return user

  const rows: SavedDocument[] = await db
    .select({
      id: documents.id,
      name: documents.name,
      kind: documents.kind,
      size: documents.size,
      pageCount: documents.pageCount,
      url: documents.sourceUrl,
    })
    .from(documents)
    .where(eq(documents.userId, user.id))
    .orderBy(asc(documents.createdAt))
  return Response.json(rows)
}

/**
 * POST /api/documents: add a file to the signed-in person's vector store.
 *
 * Send multipart form data with `file` and, optionally, `id` (a uuid v4).
 * After the limits are checked, the file goes through four steps:
 *   1. Extract: read the text out of the PDF, Word or text file.
 *   2. Chunk:   split the text into small, overlapping passages.
 *   3. Embed:   turn each passage into an embedding with an OpenRouter model.
 *   4. Store:   save the document, its passages and their embeddings in SQLite.
 *
 * Later, a question is embedded the same way and the closest passages are
 * handed to the chat model as context.
 */
export async function POST(request: Request) {
  const user = await requireUser()
  if (user instanceof Response) return user

  let refundUpload: (() => Promise<void>) | null = null
  try {
    if (!hasApiKey()) throw new UploadError(MISSING_KEY_MESSAGE, 500)

    const { id, file, kind } = await readUpload(request)
    refundUpload = await chargeUpload(user, file, await storedFileCount(user))

    // 1. Extract
    const { pages, pageCount } = await extractText(file, kind)
    const text = pages.map((p) => (p.page ? `Page ${p.page}\n\n${p.text}` : p.text)).join("\n\n")
    checkPages(user, pageCount ?? Math.ceil(text.length / CHARS_PER_PAGE))

    // 2. Chunk. Each page is split on its own, so every passage knows its page.
    const passages = pages.flatMap((p) =>
      splitIntoChunks(p.text).map((content) => ({ page: p.page, content }))
    )

    // 3. Embed
    await chargeRequests(user, embeddingRequestCount(passages.length))
    const embeddings = await embedTexts(passages.map((p) => p.content))

    // 4. Store, all or nothing
    await db.transaction(async (tx) => {
      await tx.insert(documents).values({ id, userId: user.id, name: file.name, kind, size: file.size, pageCount, text })
      await tx.insert(chunks).values(
        passages.map((p, i) => ({ documentId: id, page: p.page, content: p.content, embedding: embeddings[i] }))
      )
    })

    return Response.json({ id, name: file.name, pageCount, chunkCount: passages.length }, { status: 201 })
  } catch (error) {
    // A file that didn't make it in shouldn't use up one of the person's uploads.
    await refundUpload?.().catch(() => {})
    return errorResponse(error)
  }
}

async function storedFileCount(user: CurrentUser) {
  const [row] = await db.select({ n: count() }).from(documents).where(eq(documents.userId, user.id))
  return row?.n ?? 0
}

/** Reads and checks the uploaded form: a supported file under the size limit, and a valid id. */
async function readUpload(request: Request) {
  const form = await request.formData().catch(() => null)

  const file = form?.get("file")
  if (!(file instanceof File)) {
    throw new UploadError('Send the file in a form field named "file".', 400)
  }
  const kind = kindOf(file)
  if (!kind) {
    throw new UploadError("Use a PDF, Word (.docx) or text (.txt, .md) file.", 415)
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new UploadError("Files can be up to 25 MB.", 413)
  }

  const id = form?.get("id") ?? uuidv4()
  if (typeof id !== "string" || !isUuid(id)) {
    throw new UploadError("The document id must be a uuid.", 400)
  }

  return { id, file, kind }
}

function errorResponse(error: unknown) {
  if (error instanceof UploadError || error instanceof LimitError) {
    return Response.json({ error: error.message }, { status: error.status })
  }
  const openRouterMessage = describeOpenRouterError(error)
  if (openRouterMessage) {
    return Response.json({ error: openRouterMessage }, { status: 502 })
  }

  console.error("Upload failed:", error)
  const noTables = String(error).includes("no such table")
  return Response.json(
    {
      error: noTables
        ? "The database isn't set up yet. Run `pnpm db:push`, then try again."
        : "Something went wrong while saving this file.",
    },
    { status: 500 }
  )
}
