import type { DocKind, FilePreview } from "@/lib/types"

const SNIPPET_LENGTH = 420
const THUMBNAIL_WIDTH = 256

function plural(count: number, word: string) {
  return `${count.toLocaleString()} ${word}${count === 1 ? "" : "s"}`
}

function isDocx(file: File) {
  return file.name.toLowerCase().endsWith(".docx")
}

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs")
let pdfjs: Promise<PdfJs> | null = null

/** Loads pdf.js on first use, with its parser in a web worker. */
function loadPdfJs() {
  pdfjs ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((lib) => {
    lib.GlobalWorkerOptions.workerPort = new Worker(new URL("./pdf.worker.ts", import.meta.url), {
      type: "module",
    })
    return lib
  })
  return pdfjs
}

/**
 * Opens a PDF for the full preview, from a file this browser has or from a
 * URL (the demo's samples). Call `destroy` when done with it.
 */
export async function loadPdf(source: File | string) {
  const lib = await loadPdfJs()
  const task = lib.getDocument(typeof source === "string" ? { url: source } : { data: new Uint8Array(await source.arrayBuffer()) })
  return { pdf: await task.promise, destroy: () => task.destroy() }
}

export type PdfDocument = Awaited<ReturnType<typeof loadPdf>>["pdf"]

async function previewPdf(file: File): Promise<FilePreview> {
  const lib = await loadPdfJs()
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    const pdf = await task.promise
    const page = await pdf.getPage(1)
    const viewport = page.getViewport({ scale: THUMBNAIL_WIDTH / page.getViewport({ scale: 1 }).width })
    const canvas = document.createElement("canvas")
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    await page.render({ canvas, viewport }).promise
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
    return {
      thumbnail: blob ? URL.createObjectURL(blob) : undefined,
      meta: plural(pdf.numPages, "page"),
    }
  } finally {
    void task.destroy()
  }
}

/** The plain text of a .docx file. Older .doc files can't be read in the browser. */
export async function readWordText(file: File) {
  if (!isDocx(file)) throw new Error("legacy-doc")
  const { extractRawText } = await import("mammoth")
  const { value } = await extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return value
}

async function previewWord(file: File): Promise<FilePreview> {
  if (!isDocx(file)) return {}
  const text = await readWordText(file)
  const words = text.split(/\s+/).filter(Boolean).length
  return { snippet: text.slice(0, SNIPPET_LENGTH), meta: plural(words, "word") }
}

async function previewText(file: File): Promise<FilePreview> {
  const text = await file.text()
  return { snippet: text.slice(0, SNIPPET_LENGTH), meta: plural(text.split("\n").length, "line") }
}

/**
 * Builds the card preview for a file. Never throws: a file that can't be
 * previewed just gets its type icon instead.
 */
export async function buildPreview(file: File, kind: DocKind): Promise<FilePreview> {
  try {
    if (kind === "pdf") return await previewPdf(file)
    if (kind === "word") return await previewWord(file)
    return await previewText(file)
  } catch {
    return {}
  }
}

/** Revokes the object URLs a file and its preview hold. */
export function releaseFileUrls(doc: { url?: string; preview?: FilePreview }) {
  if (doc.url) URL.revokeObjectURL(doc.url)
  if (doc.preview?.thumbnail) URL.revokeObjectURL(doc.preview.thumbnail)
}
