/**
 * The browser's side of the backend. Components and stores call these
 * functions and never fetch the API themselves.
 *   fetchDocuments   → GET /api/documents
 *   indexDocument    → POST /api/documents
 *   fetchDocumentText → GET /api/documents/:id
 *   deleteDocument   → DELETE /api/documents/:id
 *   fetchChats       → GET /api/chats
 *   deleteSavedChat  → DELETE /api/chats/:id
 *   streamAnswer     → POST /api/chat
 *   fetchUsage       → GET /api/usage
 *   fetchModels      → GET /api/models
 */
import type { AnswerEvent, Chat, LibraryDoc, ModelOption, SavedDocument, StreamEvent, UsageSummary } from "@/lib/types"

/** Reads `{ error }` from a failed response, falling back to the status code. */
async function errorFrom(response: Response, fallback: string) {
  const body = await response.json().catch(() => null)
  return new Error(body?.error ?? `${fallback} (${response.status})`)
}

/** The signed-in person's stored files, from this visit and earlier ones. */
export async function fetchDocuments(): Promise<SavedDocument[]> {
  const response = await fetch("/api/documents", { cache: "no-store" })
  if (!response.ok) throw await errorFrom(response, "Couldn't load your documents")
  return response.json()
}

/** The text the server read out of a stored file, for previewing it without the file itself. */
export async function fetchDocumentText(id: string): Promise<string> {
  const response = await fetch(`/api/documents/${id}`, { cache: "no-store" })
  if (!response.ok) throw await errorFrom(response, "Couldn't open this file")
  return response.text()
}

/** Removes a stored file, so answers stop using it. */
export async function deleteDocument(id: string): Promise<void> {
  const response = await fetch(`/api/documents/${id}`, { method: "DELETE" })
  if (!response.ok) throw await errorFrom(response, "Couldn't remove this file")
}

export type IndexedDocument = { id: string; name: string; pageCount: number | null; chunkCount: number }

/**
 * Uploads a file to the vector store. Resolves once the server has read,
 * chunked and embedded it; rejects with the server's explanation otherwise.
 */
export async function indexDocument(doc: LibraryDoc): Promise<IndexedDocument> {
  const form = new FormData()
  form.set("id", doc.id)
  if (!doc.file) throw new Error("This file is already saved.")
  form.set("file", doc.file, doc.name)

  const response = await fetch("/api/documents", { method: "POST", body: form })
  if (!response.ok) throw await errorFrom(response, "Upload failed")
  return response.json()
}

/** The signed-in person's saved chats, newest first, with their messages. */
export async function fetchChats(): Promise<Chat[]> {
  const response = await fetch("/api/chats", { cache: "no-store" })
  if (!response.ok) throw await errorFrom(response, "Couldn't load your chats")
  return response.json()
}

/** Deletes a saved chat and its messages. */
export async function deleteSavedChat(id: string): Promise<void> {
  const response = await fetch(`/api/chats/${id}`, { method: "DELETE" })
  if (!response.ok) throw await errorFrom(response, "Couldn't delete this chat")
}

export type AnswerRequest = {
  /** The chat the question belongs to. The server saves both and reads the earlier messages itself. */
  chatId: string
  question: string
  /** Files attached to this question. */
  attachmentIds: string[]
  /** The OpenRouter model to answer with. */
  model: string
}

/**
 * Asks the server and yields the answer as it's written: `token` events with
 * pieces of text, then a `sources` event if the answer cited any documents.
 * Throws with a readable message if the server reports an error.
 */
export async function* streamAnswer(request: AnswerRequest, signal: AbortSignal): AsyncGenerator<AnswerEvent> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  })
  if (!response.ok || !response.body) throw await errorFrom(response, "The answer failed")

  // The body is newline-delimited JSON: one event per line.
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ""
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split("\n")
    buffer = lines.pop() ?? ""
    for (const line of lines) {
      if (!line.trim()) continue
      const event = JSON.parse(line) as StreamEvent
      if (event.type === "error") throw new Error(event.message)
      yield event
    }
  }
}

/** What's left of the signed-in person's questions and uploads. */
export async function fetchUsage(): Promise<UsageSummary> {
  const response = await fetch("/api/usage", { cache: "no-store" })
  if (!response.ok) throw await errorFrom(response, "Couldn't load usage")
  return response.json()
}

/** OpenRouter's current free models, trimmed to what the picker shows. */
export async function fetchModels(): Promise<ModelOption[]> {
  const response = await fetch("/api/models")
  if (!response.ok) throw await errorFrom(response, "Couldn't load the model list")
  return response.json()
}
