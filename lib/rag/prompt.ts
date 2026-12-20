import "server-only"

import type { Passage } from "@/lib/rag/search"
import type { DocKind, Source } from "@/lib/types"

const ASSISTANT = "You are duck-duck-chat, a helpful assistant. Answer clearly and use Markdown when it helps."

/** Passages from one page of one file, under the number the model cites them by. */
export type NumberedSource = {
  n: number
  documentId: string
  documentName: string
  kind: DocKind
  page: number | null
  /** Best match first. */
  passages: string[]
}

/**
 * Numbers the matching passages for the model, from 1. Passages from the same
 * page of the same file share a number, so each [n] in the answer points to
 * exactly one file and page, and the browser can show one source per number.
 */
export function numberSources(passages: Passage[]): NumberedSource[] {
  const byPage = new Map<string, NumberedSource>()
  for (const p of passages) {
    const key = `${p.documentId}:${p.page}`
    let source = byPage.get(key)
    if (!source) {
      source = { n: byPage.size + 1, documentId: p.documentId, documentName: p.documentName, kind: p.kind, page: p.page, passages: [] }
      byPage.set(key, source)
    }
    source.passages.push(p.content)
  }
  return [...byPage.values()]
}

/**
 * Step 5: the instructions sent with the question. With no matching passages
 * the model is a normal assistant; with some, it gets them as numbered context.
 */
export function buildInstructions(sources: NumberedSource[]) {
  if (sources.length === 0) return ASSISTANT

  const context = sources
    .map((s) => `[${s.n}] ${s.documentName}${s.page ? `, page ${s.page}` : ""}\n${s.passages.join("\n\n")}`)
    .join("\n\n")

  return `${ASSISTANT}

The user has shared files. These passages from them may help with the question:

${context}

How to use them:
- If they help answer the question, base your answer on them and cite each passage you use by its number in square brackets, like [1] or [2][3].
- The user may mean these files without naming them, as in "this", "my resume" or "my experience". Answer those questions from the passages.
- If they don't relate to the question, ignore them and answer normally, without citations.
- Only cite a passage for something it actually says.`
}

/** A short preview of a passage, shown when hovering a source. */
function excerpt(text: string, length = 280) {
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text
}

/** Citation markers: [1], [2][3] (two markers) and [1, 2]. The browser finds them with the same pattern. */
const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\]/g

/**
 * The sources the answer actually cited, in number order, for the browser.
 * An answer that cites nothing (a general question) gets no sources.
 */
export function citedSources(answer: string, sources: NumberedSource[]): Source[] {
  const cited = new Set<number>()
  for (const match of answer.matchAll(CITATION)) {
    for (const n of match[1].split(",")) cited.add(Number(n))
  }

  return sources
    .filter((s) => cited.has(s.n))
    .map((s) => ({
      n: s.n,
      docId: s.documentId,
      docName: s.documentName,
      kind: s.kind,
      page: s.page ?? undefined,
      excerpt: excerpt(s.passages[0]),
    }))
}
