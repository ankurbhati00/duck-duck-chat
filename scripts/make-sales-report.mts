// Draws the demo's sample sales report into public/samples/ as a PDF.
// The figures and wording come from lib/demo/sales-report.ts, the same
// source the app indexes, so the PDF and the answers always agree.
// Run it with `pnpm samples:build` after changing that file.
import { writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib"

import {
  COMPANY,
  FICTION_NOTE,
  REPORT_FILE_NAME,
  REPORT_PAGES,
  REPORT_PERIOD,
  REPORT_SUBTITLE,
  REPORT_TITLE,
  type Align,
  type Block,
} from "../lib/demo/sales-report.ts"

const WIDTH = 612 // US Letter, in points
const HEIGHT = 792
const MARGIN = 54
const CONTENT = WIDTH - MARGIN * 2

const INK = rgb(0.11, 0.11, 0.1)
const MUTED = rgb(0.42, 0.42, 0.4)
const LINE = rgb(0.85, 0.85, 0.83)
const BRAND = rgb(0.09, 0.4, 0.25) // grocery green
const BRAND_TINT = rgb(0.9, 0.95, 0.92)

const pdf = await PDFDocument.create()
pdf.setTitle(REPORT_TITLE)
pdf.setAuthor(`${COMPANY} (fictional)`)
pdf.setSubject(FICTION_NOTE)
const regular = await pdf.embedFont(StandardFonts.Helvetica)
const bold = await pdf.embedFont(StandardFonts.HelveticaBold)

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

/** Draws one block at `y` (its top) and returns the y below it. */
function drawBlock(page: PDFPage, block: Block, y: number): number {
  if (block.type === "heading") {
    page.drawText(block.text, { x: MARGIN, y: y - 13, size: 12, font: bold, color: BRAND })
    return y - 24
  }

  if (block.type === "note") {
    page.drawText(block.text, { x: MARGIN, y: y + 6, size: 8, font: regular, color: MUTED })
    return y - 10
  }

  if (block.type === "paragraph") {
    const size = 10.5
    const leading = 15
    for (const line of wrap(block.text, regular, size, CONTENT)) {
      page.drawText(line, { x: MARGIN, y: y - size, size, font: regular, color: INK })
      y -= leading
    }
    return y - 8
  }

  if (block.type === "table") {
    const size = 9
    const rowHeight = 18
    const pad = 6
    // Columns as wide as their widest cell, stretched to fill the width.
    const natural = block.columns.map((column, c) =>
      Math.max(
        bold.widthOfTextAtSize(column, size),
        ...block.rows.map((row) => regular.widthOfTextAtSize(row[c] ?? "", size))
      ) + pad * 2
    )
    const scale = CONTENT / natural.reduce((a, b) => a + b, 0)
    const widths = natural.map((w) => w * scale)

    const drawRow = (cells: string[], font: PDFFont, top: number, align: Align[]) => {
      let x = MARGIN
      cells.forEach((cell, c) => {
        const textWidth = font.widthOfTextAtSize(cell, size)
        const left = align[c] === "right" ? x + widths[c] - pad - textWidth : x + pad
        page.drawText(cell, { x: left, y: top - 12.5, size, font, color: INK })
        x += widths[c]
      })
    }

    page.drawRectangle({ x: MARGIN, y: y - rowHeight, width: CONTENT, height: rowHeight, color: BRAND_TINT })
    drawRow(block.columns, bold, y, block.align)
    y -= rowHeight
    block.rows.forEach((row, r) => {
      const isTotal = row[0] === "Total"
      page.drawLine({
        start: { x: MARGIN, y },
        end: { x: MARGIN + CONTENT, y },
        thickness: isTotal ? 1 : 0.5,
        color: isTotal ? INK : LINE,
      })
      drawRow(row, isTotal ? bold : regular, y, block.align)
      y -= rowHeight
      if (r === block.rows.length - 1) {
        page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + CONTENT, y }, thickness: 0.5, color: LINE })
      }
    })
    return y - 16
  }

  // Bars
  const size = 9
  const labelWidth = 120
  const valueWidth = 60
  const barMax = CONTENT - labelWidth - valueWidth
  const max = Math.max(...block.bars.map((b) => b.value))
  for (const bar of block.bars) {
    page.drawText(bar.label, { x: MARGIN, y: y - 10, size, font: regular, color: INK })
    const width = (bar.value / max) * barMax
    page.drawRectangle({ x: MARGIN + labelWidth, y: y - 12, width, height: 12, color: BRAND })
    page.drawText(bar.display, { x: MARGIN + labelWidth + width + 6, y: y - 10, size, font: bold, color: INK })
    y -= 19
  }
  return y - 10
}

REPORT_PAGES.forEach((reportPage, index) => {
  const page = pdf.addPage([WIDTH, HEIGHT])
  let y = HEIGHT - MARGIN

  // Running header
  page.drawText(COMPANY, { x: MARGIN, y: y - 9, size: 9, font: bold, color: BRAND })
  const subtitle = REPORT_SUBTITLE
  page.drawText(subtitle, { x: WIDTH - MARGIN - regular.widthOfTextAtSize(subtitle, 9), y: y - 9, size: 9, font: regular, color: MUTED })
  page.drawLine({ start: { x: MARGIN, y: y - 16 }, end: { x: WIDTH - MARGIN, y: y - 16 }, thickness: 0.75, color: LINE })
  y -= 40

  if (index === 0) {
    for (const line of wrap(REPORT_TITLE, bold, 20, CONTENT)) {
      page.drawText(line, { x: MARGIN, y: y - 20, size: 20, font: bold, color: INK })
      y -= 26
    }
    page.drawText(REPORT_PERIOD, { x: MARGIN, y: y - 8, size: 10, font: regular, color: MUTED })
    y -= 38
  }

  page.drawText(reportPage.title, { x: MARGIN, y: y - 16, size: 16, font: bold, color: INK })
  y -= 32

  for (const block of reportPage.blocks) y = drawBlock(page, block, y)
  if (y < MARGIN + 30) throw new Error(`"${reportPage.title}" doesn't fit on one page.`)

  // Footer
  page.drawText(FICTION_NOTE, { x: MARGIN, y: MARGIN - 18, size: 8, font: regular, color: MUTED })
  const number = `Page ${index + 1} of ${REPORT_PAGES.length}`
  page.drawText(number, { x: WIDTH - MARGIN - regular.widthOfTextAtSize(number, 8), y: MARGIN - 18, size: 8, font: regular, color: MUTED })
})

const out = fileURLToPath(new URL(`../public/samples/${REPORT_FILE_NAME}`, import.meta.url))
const bytes = await pdf.save()
await writeFile(out, bytes)
// The app lists the file with its size, without reading public/ at runtime.
const info = fileURLToPath(new URL("../lib/demo/sales-report-file.json", import.meta.url))
await writeFile(info, `${JSON.stringify({ bytes: bytes.length }, null, 2)}\n`)
console.log(`Wrote ${out} (${bytes.length} bytes)`)
