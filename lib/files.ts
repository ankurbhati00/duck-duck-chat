import type { DocKind } from "@/lib/types"

export const ACCEPTED_FILES = ".pdf,.doc,.docx,.txt,.md"
export const MAX_FILE_BYTES = 25 * 1024 * 1024

const KIND_BY_EXTENSION: Record<string, DocKind> = {
  pdf: "pdf",
  doc: "word",
  docx: "word",
  txt: "text",
  md: "text",
}

export const KIND_LABEL: Record<DocKind, string> = {
  pdf: "PDF",
  word: "Word",
  text: "Text",
}

export function kindOf(file: File): DocKind | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  return KIND_BY_EXTENSION[extension] ?? null
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
