"use client"

import { useEffect, useRef, useState } from "react"

import { FileTile } from "@/components/chat/brand"
import { Markdown } from "@/components/chat/markdown"
import { PdfPages } from "@/components/chat/pdf-pages"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { fetchDocumentText } from "@/lib/api"
import { formatBytes, KIND_LABEL } from "@/lib/files"
import { readWordText } from "@/lib/preview"
import { useRestoreFocus } from "@/components/chat/use-restore-focus"
import { useChatStore } from "@/lib/stores/chat-store"
import type { LibraryDoc } from "@/lib/types"

const MAX_PREVIEW_CHARS = 300_000

export function FilePreviewDialog() {
  const { doc, open, page } = useChatStore((s) => s.preview)
  const onOpenChange = useChatStore((s) => s.setPreviewOpen)
  const contentRef = useRef<HTMLDivElement>(null)
  const focus = useRestoreFocus()
  const facts = doc
    ? [KIND_LABEL[doc.kind], doc.preview?.meta, formatBytes(doc.size)].filter(Boolean).join(", ")
    : ""

  return (
    <Dialog open={open && doc !== null} onOpenChange={onOpenChange}>
      <DialogContent
        ref={contentRef}
        // Focus the dialog itself, so Escape closes it straight away.
        onOpenAutoFocus={(event) => {
          focus.remember()
          event.preventDefault()
          contentRef.current?.focus()
        }}
        onCloseAutoFocus={focus.onCloseAutoFocus}
        className="flex h-[min(88svh,56rem)] outline-none flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        {doc && (
          <>
            <DialogHeader className="flex-row items-center gap-3 border-b px-5 py-3 pr-12 text-left">
              <FileTile kind={doc.kind} name={doc.name} />
              <div className="min-w-0">
                <DialogTitle className="truncate text-sm">{doc.name}</DialogTitle>
                <DialogDescription className="text-xs">{facts}</DialogDescription>
              </div>
            </DialogHeader>
            <div className="min-h-0 flex-1 bg-muted/50">
              {doc.kind === "pdf" && (doc.file || doc.url) ? (
                <PdfPages key={doc.id} source={doc.file ?? doc.url!} name={doc.name} startPage={page} />
              ) : (
                <TextPreview key={doc.id} doc={doc} startPage={page} />
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The file's text: read here when this browser has the file, otherwise the text the server read. */
function readFullText(doc: LibraryDoc) {
  if (!doc.file) return fetchDocumentText(doc.id)
  return doc.kind === "word" ? readWordText(doc.file) : doc.file.text()
}

/**
 * Where page `page` starts in the text the server read from a PDF. The server
 * puts "Page N" on its own line before each page (app/api/documents/route.ts).
 */
function pageStart(text: string, page: number) {
  const at = text.indexOf(`\n\nPage ${page}\n\n`)
  // Page 1 starts the text, where the preview opens anyway.
  return at === -1 ? 0 : at + 2
}

function TextPreview({ doc, startPage }: { doc: LibraryDoc; startPage?: number }) {
  const [state, setState] = useState<{ text?: string; failed?: boolean }>({})
  const pageRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let active = true
    readFullText(doc).then(
      (text) => active && setState({ text }),
      () => active && setState({ failed: true })
    )
    return () => {
      active = false
    }
  }, [doc])

  // Opened from a citation: scroll to the cited page once the text is in.
  useEffect(() => {
    pageRef.current?.scrollIntoView({ block: "start" })
  }, [state.text])

  if (state.failed) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <p className="max-w-sm text-sm text-muted-foreground">
          {doc.name.toLowerCase().endsWith(".doc")
            ? "This older Word format can't be shown in the browser. Save it as .docx to preview it here."
            : "This file couldn't be opened for preview."}
        </p>
      </div>
    )
  }

  if (state.text === undefined) {
    return (
      <div className="grid h-full place-items-center">
        <Spinner className="size-5 text-muted-foreground" aria-label="Opening file" />
      </div>
    )
  }

  const truncated = state.text.length > MAX_PREVIEW_CHARS
  const text = truncated ? state.text.slice(0, MAX_PREVIEW_CHARS) : state.text
  const isMarkdown = doc.name.toLowerCase().endsWith(".md")
  // Without the file, a PDF or Word document is shown as the text the server read from it.
  const fromServer = !doc.file && doc.kind !== "text"
  const split = fromServer && doc.kind === "pdf" && startPage ? pageStart(text, startPage) : 0

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-8">
      <article
        className="mx-auto max-w-[72ch] rounded-lg border bg-card px-6 py-8 sm:px-10"
        style={{ boxShadow: "var(--sheet-shadow)" }}
      >
        {isMarkdown ? (
          <Markdown content={text} className="prose-chat" />
        ) : (
          <div className="font-sans text-[14px] leading-relaxed whitespace-pre-wrap">
            {split > 0 ? (
              <>
                {text.slice(0, split)}
                <span ref={pageRef} className="scroll-mt-8" />
                {text.slice(split)}
              </>
            ) : (
              text || "This file is empty."
            )}
          </div>
        )}
        {fromServer && (
          <p className="mt-6 border-t pt-4 text-xs text-muted-foreground">
            This is the text read from the file. Add the file again to see the original layout.
          </p>
        )}
        {truncated && (
          <p className="mt-6 border-t pt-4 text-xs text-muted-foreground">
            Showing the first part of this file. The whole file is still searched.
          </p>
        )}
      </article>
    </div>
  )
}
