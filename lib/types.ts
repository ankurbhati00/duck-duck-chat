export type ModelOption = {
  id: string
  name: string
  /** Short hint shown next to the model name, e.g. "Reasoning". */
  tag?: string
}

export type DocKind = "pdf" | "word" | "text"

/** What the browser can show of a file before any backend reads it. */
export type FilePreview = {
  /** Object URL of the rendered first page (PDFs). */
  thumbnail?: string
  /** The opening text (Word and text files). */
  snippet?: string
  /** A short fact about the file, e.g. "12 pages". */
  meta?: string
}

export type LibraryDoc = {
  id: string
  name: string
  size: number
  kind: DocKind
  status: "reading" | "ready" | "error"
  error?: string
  /**
   * The file itself, while this browser still has it. Files saved in an earlier
   * visit (or the demo's sample) have none: their preview shows the text the server read.
   */
  file?: File
  /** Object URL of the file itself, for the full preview. Set together with `file`. */
  url?: string
  preview?: FilePreview
}

/** A stored file as GET /api/documents lists it. */
export type SavedDocument = {
  id: string
  name: string
  kind: DocKind
  size: number
  pageCount: number | null
  /** Where the original file opens: set for the demo's sample files only. */
  url: string | null
}

/** A file sent with a question, as the chat keeps it. */
export type AttachedFile = Pick<LibraryDoc, "id" | "name" | "size" | "kind">

/**
 * A passage an answer cited. Passages from the same page of the same file
 * share one number, so `n` matches the [n] markers in the answer.
 */
export type Source = {
  /** The number the answer cites it by, as in [2]. */
  n: number
  docId: string
  docName: string
  kind: DocKind
  page?: number
  excerpt: string
}

/**
 * What POST /api/chat streams back, one JSON object per line:
 * pieces of the answer as they're written, then the sources it cited.
 */
export type AnswerEvent = { type: "token"; text: string } | { type: "sources"; sources: Source[] }
export type StreamEvent = AnswerEvent | { type: "error"; message: string }

/** How a finished answer ended. Saved with it. */
export type AnswerStatus = "done" | "stopped" | "error"

export type ChatMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  /** Files attached to this message in the composer. */
  attachments?: LibraryDoc[]
  sources?: Source[]
  status?: "searching" | "streaming" | AnswerStatus
  error?: string
}

/** A conversation. GET /api/chats returns the signed-in person's saved ones, newest first. */
export type Chat = {
  id: string
  title: string
  /** When it was started, in milliseconds. The sidebar groups chats by it. */
  createdAt: number
  messages: ChatMessage[]
}

/** What a signed-in person may do. The admin is the one account whose email is ADMIN_EMAIL. */
export type Tier = "admin" | "user" | "guest"

/** The signed-in person, as the browser sees them. */
export type Account = {
  name: string | null
  email: string | null
  image: string | null
  tier: Tier
  /** The biggest file they may upload, in bytes. */
  maxFileBytes: number
}

type Allowance = { used: number; limit: number }

/** GET /api/usage: what's left of the person's allowance. */
export type UsageSummary = {
  tier: Tier
  /** Whether the allowances reset daily (users) or are counted once (demo guests). */
  period: "day" | "total"
  /** Null for admins, who have no limit. */
  questions: Allowance | null
  uploads: Allowance | null
  /** Admins only: OpenRouter's free requests used today by the whole app. */
  requests: Allowance | null
}
