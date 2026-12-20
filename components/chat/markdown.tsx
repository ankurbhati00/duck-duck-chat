"use client"

import { memo } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { Source } from "@/lib/types"

/**
 * Renders model output. Raw HTML in the text is ignored, not injected.
 * Given an answer's sources, its [n] markers become citations that open them.
 */
export const Markdown = memo(function Markdown({
  content,
  className,
  sources,
  onOpenSource,
}: {
  content: string
  className?: string
  sources?: Source[]
  onOpenSource?: (source: Source) => void
}) {
  const cites = sources?.length && onOpenSource ? { sources, onOpen: onOpenSource } : null

  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={cites ? [remarkGfm, remarkCitations] : [remarkGfm]}
        components={{
          a: ({ href, children }) => {
            if (cites && href?.startsWith(CITE_LINK)) {
              const n = Number(href.slice(CITE_LINK.length))
              const source = cites.sources.find((s) => s.n === n)
              // A number the answer made up, with no passage behind it: left as written.
              return source ? <Citation source={source} onOpen={cites.onOpen} /> : `[${n}]`
            }
            return (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
})

function Citation({ source, onOpen }: { source: Source; onOpen: (source: Source) => void }) {
  const page = source.page !== undefined ? `, page ${source.page}` : ""
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => onOpen(source)}
          aria-label={`Source ${source.n}: ${source.docName}${page}`}
          className="mx-px inline-flex h-[1.15rem] min-w-[1.15rem] -translate-y-px items-center justify-center rounded-[5px] border bg-card px-1 align-middle font-sans text-[10.5px] leading-none font-medium text-muted-foreground tabular-nums transition-colors hover:border-line-strong hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          {source.n}
        </button>
      </TooltipTrigger>
      <TooltipContent className="flex-col items-start gap-1 font-sans text-[13px] leading-snug">
        <span className="font-medium">
          {source.docName}
          {page}
        </span>
        <span className="opacity-80">{source.excerpt}</span>
      </TooltipContent>
    </Tooltip>
  )
}

/** Citation markers: [1], [2][3] and [1, 2], read the same way as on the server (lib/rag/prompt.ts). */
const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\]/g

/** Where a citation's link points; `a` above draws these as citations, not links. */
const CITE_LINK = "#cite-"

/** The parts of a Markdown syntax tree node that remarkCitations reads and writes. */
type MarkdownNode = { type: string; value?: string; url?: string; children?: MarkdownNode[] }

/** A remark plugin: turns each [n] in the answer's text into a link to "#cite-n". Code is left alone. */
function remarkCitations() {
  return (tree: MarkdownNode) => linkCitations(tree)
}

function linkCitations(node: MarkdownNode) {
  // Links can't hold links. Code has no children, only a value, so it's never changed.
  if (!node.children || node.type === "link" || node.type === "linkReference") return
  node.children = node.children.flatMap((child) => {
    if (child.type === "text") return splitCitations(child)
    linkCitations(child)
    return [child]
  })
}

function splitCitations(node: MarkdownNode): MarkdownNode[] {
  const text = node.value ?? ""
  const parts: MarkdownNode[] = []
  let last = 0
  for (const match of text.matchAll(CITATION)) {
    if (match.index > last) parts.push({ type: "text", value: text.slice(last, match.index) })
    for (const n of match[1].split(",")) {
      const value = n.trim()
      parts.push({ type: "link", url: `${CITE_LINK}${value}`, children: [{ type: "text", value }] })
    }
    last = match.index + match[0].length
  }
  if (last === 0) return [node]
  if (last < text.length) parts.push({ type: "text", value: text.slice(last) })
  return parts
}
