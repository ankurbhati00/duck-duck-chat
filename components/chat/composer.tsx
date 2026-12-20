"use client"

import { useEffect, useRef } from "react"
import { ArrowUpIcon, PaperclipIcon, SquareIcon } from "lucide-react"
import { useShallow } from "zustand/react/shallow"

import { AttachmentCard } from "@/components/chat/attachment-card"
import { ModelPicker, UsageMeter } from "@/components/chat/model-picker"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useChatStore } from "@/lib/stores/chat-store"
import type { LibraryDoc } from "@/lib/types"

const MAX_HEIGHT = 208
const COMPOSER_INPUT_ID = "composer-input"

/** Puts the cursor in the message box, e.g. after picking a suggestion. */
export function focusComposer() {
  requestAnimationFrame(() => document.getElementById(COMPOSER_INPUT_ID)?.focus())
}

function count(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`
}

/** A short note next to the attach button about files being read or ready, if there are any. */
function statusLine(attachments: LibraryDoc[], library: LibraryDoc[]) {
  if (attachments.length) {
    const reading = attachments.filter((d) => d.status === "reading").length
    if (reading) return `Reading ${count(reading, "file")}…`
    if (attachments.some((d) => d.status === "error")) return "Remove files that couldn't be added"
    return `${count(attachments.length, "file")} attached`
  }
  const reading = library.filter((d) => d.status === "reading").length
  const ready = library.filter((d) => d.status === "ready").length
  if (reading) return `Reading ${count(reading, "file")}…`
  if (ready) return `Answers can use ${count(ready, "document")}`
  return null
}

export function Composer() {
  const { value, attachments, library, isAnswering } = useChatStore(
    useShallow((s) => ({
      value: s.draft,
      attachments: s.attachments,
      library: s.docs,
      isAnswering: s.answering !== null,
    }))
  )
  const { onChange, onSubmit, onStop, chooseFiles, addFiles, onRemoveAttachment, onOpenFile } = useChatStore(
    useShallow((s) => ({
      onChange: s.setDraft,
      onSubmit: s.send,
      onStop: s.stop,
      chooseFiles: s.chooseFiles,
      addFiles: s.addFiles,
      onRemoveAttachment: s.removeAttachment,
      onOpenFile: s.openFile,
    }))
  )
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Grow with the text, up to a limit, in every browser.
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`
  }, [value])

  // After files are attached, put the cursor back so the question can be typed.
  const attachedCount = useRef(attachments.length)
  useEffect(() => {
    if (attachments.length > attachedCount.current) textareaRef.current?.focus()
    attachedCount.current = attachments.length
  }, [attachments.length])

  const filesSettled = attachments.every((d) => d.status === "ready")
  const canSend = value.trim().length > 0 && !isAnswering && filesSettled

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) void onSubmit()
      }}
    >
      <div className="rounded-xl border-[1.5px] border-line-strong bg-card transition-[border-color,box-shadow] duration-150 focus-within:border-pop-border focus-within:shadow-pop">
        {attachments.length > 0 && (
          <div
            role="list"
            aria-label="Attached files"
            className="flex gap-2 overflow-x-auto px-3 pt-3 pb-1"
          >
            {attachments.map((doc) => (
              <div role="listitem" key={doc.id}>
                <AttachmentCard
                  doc={doc}
                  onOpen={() => onOpenFile(doc)}
                  onRemove={() => onRemoveAttachment(doc.id)}
                />
              </div>
            ))}
          </div>
        )}
        <Textarea
          ref={textareaRef}
          id={COMPOSER_INPUT_ID}
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onPaste={(event) => {
            const files = Array.from(event.clipboardData.files)
            if (files.length === 0) return
            event.preventDefault()
            addFiles(files, "composer")
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              if (canSend) void onSubmit()
            }
          }}
          placeholder={attachments.length ? "Ask about these files…" : "Ask anything…"}
          aria-label="Message"
          className="max-h-52 min-h-12 resize-none rounded-none border-0 bg-transparent px-4 pt-3.5 pb-1 font-sans text-[15px] leading-6 shadow-none focus-visible:ring-0 md:text-[15px] dark:bg-transparent"
        />
        <div className="flex items-center gap-1.5 px-2 pb-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => chooseFiles("composer")} aria-label="Attach files">
                <PaperclipIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Attach files</TooltipContent>
          </Tooltip>
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" aria-live="polite">
            {statusLine(attachments, library)}
          </span>
          <UsageMeter />
          <ModelPicker />
          <div>
            {isAnswering ? (
              <Button type="button" variant="pop" size="icon-sm" onClick={onStop} aria-label="Stop answering">
                <SquareIcon className="size-3 fill-current" />
              </Button>
            ) : (
              <Button type="submit" variant="pop" size="icon-sm" disabled={!canSend} aria-label="Send">
                <ArrowUpIcon />
              </Button>
            )}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-muted-foreground">
        AI can make mistakes. Check anything important.
      </p>
    </form>
  )
}
