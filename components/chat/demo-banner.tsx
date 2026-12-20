import Link from "next/link"

/** Shown to demo guests: what the demo is, and the way to a real account. */
export function DemoBanner() {
  return (
    <div className="flex shrink-0 items-center gap-3 border-b bg-tile-green px-4 py-2 text-xs text-secondary-foreground">
      <span className="min-w-0 flex-1">
        <span className="font-semibold text-foreground">You&apos;re trying the demo.</span>{" "}
        <span className="hidden sm:inline">
          A few questions and uploads are included. Your files and chats are deleted after a day.
        </span>
      </span>
      <Link
        href="/signup"
        className="shrink-0 rounded-sm font-semibold text-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
      >
        Create a free account
      </Link>
    </div>
  )
}
