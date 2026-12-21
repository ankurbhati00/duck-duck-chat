import { APP_NAME } from "@/lib/constants"
import { cn } from "@/lib/utils"
import type { DocKind } from "@/lib/types"

export const TILE_BG: Record<DocKind, string> = {
  pdf: "bg-tile-pdf",
  word: "bg-tile-word",
  text: "bg-tile-text",
}

/**
 * The app's name as a logo, in the same ink-and-pastel style as the start
 * screen's drawing: two tilted paper tags, "Duck" and "Duck", then "Chat"
 * in the green speech bubble. Screen readers hear the plain name.
 */
export function Wordmark({ className }: { className?: string }) {
  const tag = "rounded-[5px] border-[1.5px] border-tile-stroke px-1.5 text-foreground shadow-pop-sm"
  return (
    <span
      role="img"
      aria-label={APP_NAME}
      className={cn(
        "inline-flex shrink-0 items-center gap-[3px] font-heading text-[13px] leading-5 font-bold tracking-tight select-none",
        className
      )}
    >
      <span aria-hidden className={cn(tag, "-rotate-3 bg-tile-pdf")}>
        Duck
      </span>
      <span aria-hidden className={cn(tag, "rotate-2 bg-tile-word")}>
        Duck
      </span>
      <span
        aria-hidden
        className="relative ml-0.5 rounded-lg border-[1.5px] border-pop-border bg-pop px-2 text-pop-foreground shadow-pop-sm"
      >
        Chat
        {/* The bubble's tail, drawn over the bottom border so the two join up. */}
        <svg viewBox="0 0 10 8" className="absolute top-full left-2 -mt-[1.5px] h-2 w-2.5 overflow-visible">
          <path d="M1 0V7L8 0Z" fill="var(--pop)" />
          <path d="M1 0V7L8 0" fill="none" stroke="var(--pop-border)" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      </span>
    </span>
  )
}

/** A document with a reply bubble, drawn like the reference's ink-and-pastel icons. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-6", className)}>
      <rect
        x="4"
        y="3"
        width="17"
        height="22"
        rx="3"
        fill="var(--tile-pdf)"
        stroke="var(--tile-stroke)"
        strokeWidth="2"
      />
      <path
        d="M8.5 9H16.5M8.5 13H14"
        stroke="var(--tile-stroke)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M15.5 15.5h10a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3h-4.5l-3.5 3v-3h-2a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3z"
        fill="var(--pop)"
        stroke="var(--tile-stroke)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Sheet({
  x,
  y,
  fill,
  className,
  lines,
}: {
  x: number
  y: number
  fill: string
  className?: string
  lines: number[]
}) {
  return (
    <g className={className}>
      <rect x={x + 2} y={y + 3} width="62" height="82" rx="9" fill="var(--drop)" />
      <rect
        x={x}
        y={y}
        width="62"
        height="82"
        rx="9"
        fill={fill}
        stroke="var(--tile-stroke)"
        strokeWidth="2.2"
      />
      {lines.map((width, i) => (
        <path
          key={i}
          d={`M${x + 11} ${y + 17 + i * 10}h${width}`}
          stroke="var(--tile-stroke)"
          strokeOpacity="0.4"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      ))}
    </g>
  )
}

/** Three files fanned out with a reply bubble in front. */
export function DocsIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="26 6 160 124" aria-hidden className={cn("h-auto w-44", className)}>
      <Sheet x={42} y={24} fill="var(--tile-text)" className="fan-left" lines={[30, 38, 24]} />
      <Sheet x={88} y={18} fill="var(--tile-word)" className="fan-right" lines={[36, 28, 40]} />
      <Sheet x={64} y={32} fill="var(--tile-pdf)" lines={[38, 30, 40, 22]} />
      <path
        d="M126 72h40a12 12 0 0 1 12 12v14a12 12 0 0 1-12 12h-24l-10 9v-9h-6a12 12 0 0 1-12-12v-14a12 12 0 0 1 12-12z"
        fill="var(--drop)"
        transform="translate(2 3)"
      />
      <path
        d="M126 72h40a12 12 0 0 1 12 12v14a12 12 0 0 1-12 12h-24l-10 9v-9h-6a12 12 0 0 1-12-12v-14a12 12 0 0 1 12-12z"
        fill="var(--pop)"
        stroke="var(--tile-stroke)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {[132, 146, 160].map((cx) => (
        <circle key={cx} cx={cx} cy="91" r="3.6" fill="var(--tile-stroke)" />
      ))}
    </svg>
  )
}

/** A small pastel tile that says what kind of file this is. */
export function FileTile({
  kind,
  name,
  className,
}: {
  kind: DocKind
  name: string
  className?: string
}) {
  const extension = (name.split(".").pop() ?? "").slice(0, 4).toUpperCase()
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-[7px] border-[1.3px] border-tile-stroke text-[8px] font-bold tracking-tight text-foreground shadow-pop-sm",
        TILE_BG[kind],
        className
      )}
    >
      {extension}
    </span>
  )
}
