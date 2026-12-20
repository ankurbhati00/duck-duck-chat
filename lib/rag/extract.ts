import "server-only"

import { extractRawText } from "mammoth"
import { extractText as extractPdfText } from "unpdf"

import type { DocKind } from "@/lib/types"

/** The text of one page. Word and text files have no pages, so they come back as a single page with `page: null`. */
export type Page = { page: number | null; text: string }

/** A problem with the upload that the person can fix, with a message to show them. */
export class UploadError extends Error {
  constructor(
    message: string,
    readonly status = 422
  ) {
    super(message)
  }
}

/** Collapses runs of spaces and blank lines left over from the file's layout. */
function tidy(text: string) {
  return text
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

async function readPages(file: File, kind: DocKind): Promise<{ pages: Page[]; pageCount: number | null }> {
  if (kind === "pdf") {
    const { totalPages, text } = await extractPdfText(new Uint8Array(await file.arrayBuffer()), {
      mergePages: false,
    })
    return { pageCount: totalPages, pages: text.map((pageText, i) => ({ page: i + 1, text: pageText })) }
  }

  if (kind === "word") {
    if (file.name.toLowerCase().endsWith(".doc")) {
      throw new UploadError("Older Word files (.doc) can't be read. Save it as .docx and attach it again.", 415)
    }
    const { value } = await extractRawText({ buffer: Buffer.from(await file.arrayBuffer()) })
    return { pageCount: null, pages: [{ page: null, text: value }] }
  }

  return { pageCount: null, pages: [{ page: null, text: await file.text() }] }
}

/** Step 1 of the pipeline: get the plain text out of a PDF, Word or text file. */
export async function extractText(file: File, kind: DocKind) {
  let result
  try {
    result = await readPages(file, kind)
  } catch (error) {
    if (error instanceof UploadError) throw error
    throw new UploadError("This file couldn't be read. It may be damaged or password-protected.")
  }

  const pages = result.pages.map((p) => ({ ...p, text: tidy(p.text) })).filter((p) => p.text.length > 0)
  if (pages.length === 0) {
    throw new UploadError(
      kind === "pdf"
        ? "This PDF has no selectable text. If it's a scan, it needs OCR first."
        : "This file has no text in it."
    )
  }
  return { pages, pageCount: result.pageCount }
}
