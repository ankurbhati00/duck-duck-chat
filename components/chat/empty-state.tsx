"use client"

import { ArrowUpRightIcon } from "lucide-react"

import { useAccount } from "@/components/account-provider"
import { DocsIllustration } from "@/components/chat/brand"
import { focusComposer } from "@/components/chat/composer"
import { useChatStore } from "@/lib/stores/chat-store"

/** Everyday tasks that work without any files. */
const GENERAL_SUGGESTIONS = [
  "Write a polite email asking my manager for a day off",
  "Explain how compound interest works, with an example",
  "Give me a simple 7-day healthy meal plan",
  "Help me prepare for a job interview",
]

/**
 * For demo guests, about the sample report they start with (lib/demo/sales-report.ts).
 * In plain words, and each answered on a different page, so the citations vary.
 */
const DEMO_SUGGESTIONS = [
  "Summarize QuickHaat's year in five bullet points",
  "Which city placed the most orders?",
  "Compare Q1 and Q4 in a table",
  "Is QuickHaat making a profit yet?",
]

/** Shown once files are attached to the message being written, so "this" means them. */
const FILE_SUGGESTIONS = [
  "Summarize this in five bullet points",
  "Explain this in simple terms",
  "List every date, deadline and amount mentioned",
  "Suggest ways to improve this",
]

export function EmptyState() {
  const hasAttachments = useChatStore((s) => s.attachments.length > 0)
  const setDraft = useChatStore((s) => s.setDraft)
  const isGuest = useAccount().tier === "guest"
  const suggestions = hasAttachments ? FILE_SUGGESTIONS : isGuest ? DEMO_SUGGESTIONS : GENERAL_SUGGESTIONS

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-6">
      {/* Smaller in short windows, so the suggestions stay in view. */}
      <DocsIllustration className="-ml-1 mb-7 [@media(max-height:50rem)]:mb-5 [@media(max-height:50rem)]:w-28" />
      <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.02em] text-balance">
        Ask anything
      </h2>
      <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-muted-foreground">
        {isGuest
          ? "The demo includes a yearly sales report from QuickHaat, a fictional grocery delivery company."
          : "Write emails, explain tricky topics, plan your week, and more."}
      </p>

      <ul className="mt-7 max-w-lg divide-y border-y">
        {suggestions.map((suggestion) => (
          <li key={suggestion}>
            <button
              type="button"
              onClick={() => {
                setDraft(suggestion)
                focusComposer()
              }}
              className="group flex w-full items-center justify-between gap-4 rounded-sm py-3 text-left text-sm text-secondary-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
            >
              <span>{suggestion}</span>
              <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
