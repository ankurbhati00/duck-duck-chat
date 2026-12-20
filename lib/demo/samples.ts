import { REPORT_FILE_NAME, REPORT_PAGES, REPORT_URL, reportPageText, reportPassages } from "@/lib/demo/sales-report"
import reportFile from "@/lib/demo/sales-report-file.json"
import type { DocKind } from "@/lib/types"

/** A file every demo guest starts with, so there's something to ask about straight away. */
export type Sample = {
  name: string
  kind: DocKind
  size: number
  pageCount: number | null
  /** The text, page by page (null page for files without pages). Shown in previews. */
  pages: { page: number | null; text: string }[]
  /** The passages to index. Without these, the pages are split the way uploads are. */
  passages?: { page: number | null; content: string }[]
  /** Where the original opens, for files in public/samples. */
  sourceUrl: string | null
}

export const SAMPLES: Sample[] = [
  {
    name: REPORT_FILE_NAME,
    kind: "pdf",
    size: reportFile.bytes,
    pageCount: REPORT_PAGES.length,
    // Indexed from the same source the PDF is drawn from (lib/demo/sales-report.ts),
    // with tables written out as sentences so each row keeps its column names.
    pages: REPORT_PAGES.map((page, i) => ({ page: i + 1, text: reportPageText(page) })),
    passages: reportPassages(),
    sourceUrl: REPORT_URL,
  },
]
