"use client"

import { useEffect, useRef, useState } from "react"

import { Spinner } from "@/components/ui/spinner"
import { loadPdf, type PdfDocument } from "@/lib/preview"

type PageSize = { width: number; height: number }

/**
 * A PDF shown as its pages only, one below the other, without the browser's
 * PDF viewer and its toolbar. Each page is drawn when it scrolls near view.
 * `startPage` (from a citation) is scrolled into view when the PDF opens.
 */
export function PdfPages({ source, name, startPage }: { source: File | string; name: string; startPage?: number }) {
  const [state, setState] = useState<{ pdf?: PdfDocument; sizes?: PageSize[]; failed?: boolean }>({})
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    let active = true
    let destroy: (() => Promise<void>) | undefined
    loadPdf(source)
      .then(async (loaded) => {
        destroy = loaded.destroy
        const { pdf } = loaded
        // Every page's shape up front, so the list has its full height before anything is drawn.
        const sizes = await Promise.all(
          Array.from({ length: pdf.numPages }, async (_, i) => {
            const { width, height } = (await pdf.getPage(i + 1)).getViewport({ scale: 1 })
            return { width, height }
          })
        )
        if (active) setState({ pdf, sizes })
      })
      .catch(() => active && setState({ failed: true }))
    return () => {
      active = false
      void destroy?.()
    }
  }, [source])

  // Every page has its full height before it's drawn, so the start page can be scrolled to straight away.
  useEffect(() => {
    if (!scroller || !state.sizes || !startPage || startPage < 2) return
    scroller.querySelector(`[data-page="${startPage}"]`)?.scrollIntoView({ block: "start" })
  }, [scroller, state.sizes, startPage])

  if (state.failed) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <p className="max-w-sm text-sm text-muted-foreground">This PDF couldn&apos;t be shown. It may be damaged or password-protected.</p>
      </div>
    )
  }
  if (!state.pdf || !state.sizes) {
    return (
      <div className="grid h-full place-items-center">
        <Spinner className="size-5 text-muted-foreground" aria-label="Opening file" />
      </div>
    )
  }

  return (
    <div ref={setScroller} className="h-full overflow-y-auto p-3 sm:p-6" role="document" aria-label={name}>
      <div className="mx-auto flex max-w-[52rem] flex-col gap-4">
        {state.sizes.map((size, i) => (
          <PdfPage key={i} pdf={state.pdf!} number={i + 1} size={size} scroller={scroller} />
        ))}
      </div>
    </div>
  )
}

function PdfPage({
  pdf,
  number,
  size,
  scroller,
}: {
  pdf: PdfDocument
  number: number
  size: PageSize
  /** The scrolling list, so pages a screen or so away start drawing early. */
  scroller: HTMLElement | null
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !scroller) return
    let render: { cancel: () => void } | undefined

    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        const page = await pdf.getPage(number)
        // Sharp on high-density screens: draw at the displayed width times the pixel ratio.
        const scale = (canvas.clientWidth * window.devicePixelRatio) / size.width
        const viewport = page.getViewport({ scale })
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        const task = page.render({ canvas, viewport })
        render = task
        // Cancelled when the dialog closes mid-draw; nothing to report.
        task.promise.catch(() => {})
      },
      { root: scroller, rootMargin: "1200px 0px" }
    )
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      render?.cancel()
    }
  }, [pdf, number, size, scroller])

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Page ${number}`}
      data-page={number}
      className="block w-full scroll-mt-3 rounded-[3px] bg-white sm:scroll-mt-6"
      style={{ aspectRatio: `${size.width} / ${size.height}`, boxShadow: "var(--sheet-shadow)" }}
    />
  )
}
