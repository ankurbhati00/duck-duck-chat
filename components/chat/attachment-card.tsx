"use client"

import { XIcon } from "lucide-react"

import { FileTile, TILE_BG } from "@/components/chat/brand"
import { Spinner } from "@/components/ui/spinner"
import { formatBytes } from "@/lib/files"
import type { LibraryDoc } from "@/lib/types"
import { cn } from "@/lib/utils"

function extensionOf(name: string) {
  return (name.split(".").pop() ?? "").slice(0, 4).toUpperCase()
}

/**
 * A file shown as a small card: the first page or opening text on top,
 * name and type below. Opens the full preview when clicked.
 */
export function AttachmentCard({
  doc,
  onOpen,
  onRemove,
}: {
  doc: LibraryDoc
  onOpen: () => void
  /** Shown as an × in the corner. Leave out for files already sent. */
  onRemove?: () => void
}) {
  const { preview, status } = doc
  const detail =
    status === "reading"
      ? "Reading…"
      : status === "error"
        ? "Couldn't add"
        : (preview?.meta ?? formatBytes(doc.size))

  return (
    <div className="group/attachment relative w-34 shrink-0">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Preview ${doc.name}`}
        className={cn(
          "flex w-full flex-col overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-line-strong focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
          status === "error" && "border-destructive/60"
        )}
      >
        <span className="relative block h-17 w-full overflow-hidden border-b bg-muted/60">
          {preview?.thumbnail ? (
            // A local object URL, so there is nothing for next/image to optimize.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview.thumbnail}
              alt=""
              className="size-full bg-white object-cover object-top"
            />
          ) : preview?.snippet ? (
            <>
              <span className="block px-2 pt-1.5 font-sans text-[7.5px] leading-[1.4] whitespace-pre-line text-muted-foreground">
                {preview.snippet}
              </span>
              <span className="absolute inset-x-0 bottom-0 h-6 bg-linear-to-t from-muted to-transparent" />
            </>
          ) : (
            <span className="grid size-full place-items-center">
              <FileTile kind={doc.kind} name={doc.name} />
            </span>
          )}
          {status === "reading" && (
            <span className="absolute inset-0 grid place-items-center bg-card/55 backdrop-blur-[1px]">
              <Spinner className="size-4" aria-label={`Reading ${doc.name}`} />
            </span>
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-1 px-2 py-1.5">
          <span className="truncate text-[11px] leading-4 font-medium">{doc.name}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-[10px] leading-3.5 text-muted-foreground">
            <span
              className={cn(
                "shrink-0 rounded-[4px] border border-tile-stroke/60 px-1 text-[8.5px] font-bold text-foreground",
                TILE_BG[doc.kind]
              )}
            >
              {extensionOf(doc.name)}
            </span>
            <span className={cn("truncate", status === "error" && "text-destructive")}>{detail}</span>
          </span>
        </span>
      </button>

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${doc.name}`}
          className="absolute top-1 right-1 grid size-5 place-items-center rounded-full border border-line-strong bg-card text-foreground opacity-0 shadow-pop-sm transition-opacity group-hover/attachment:opacity-100 hover:bg-muted focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none [@media(hover:none)]:opacity-100"
        >
          <XIcon className="size-3" />
        </button>
      )}
    </div>
  )
}
