import "server-only"

/**
 * Step 2 of the pipeline: split text into small, overlapping chunks.
 *
 * Small chunks make search precise: a question matches the paragraph that
 * answers it, not a whole document. The overlap repeats the end of each chunk
 * at the start of the next, so a sentence cut at a boundary can still be found.
 */
export function splitIntoChunks(text: string, size = 1000, overlap = 200): string[] {
  const chunks: string[] = []
  let start = 0

  while (start < text.length) {
    let end = Math.min(start + size, text.length)

    // End at a paragraph or sentence break when there's one in the second half.
    if (end < text.length) {
      const breakAt = Math.max(text.lastIndexOf("\n", end), text.lastIndexOf(". ", end) + 1)
      if (breakAt > start + size / 2) end = breakAt
    }

    const chunk = text.slice(start, end).trim()
    if (chunk) chunks.push(chunk)
    if (end >= text.length) break

    // Step back by the overlap, then forward to the start of a word.
    const back = end - overlap
    const space = text.indexOf(" ", back)
    start = space !== -1 && space < end ? space + 1 : back
  }

  return chunks
}
