"use client"

import { useState } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"

import { AttachmentCard } from "@/components/chat/attachment-card"
import { FileTile, LogoMark } from "@/components/chat/brand"
import { Markdown } from "@/components/chat/markdown"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { selectMessages, selectReadyDocCount, useChatStore } from "@/lib/stores/chat-store"
import type { ChatMessage, LibraryDoc, Source } from "@/lib/types"
import { cn } from "@/lib/utils"

export function MessageList() {
  const messages = useChatStore(selectMessages)
  const readyDocCount = useChatStore(selectReadyDocCount)
  const onOpenFile = useChatStore((s) => s.openFile)
  const onOpenSource = useChatStore((s) => s.openSource)

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-8 sm:px-6">
      {messages.map((message) =>
        message.role === "user" ? (
          <UserMessage key={message.id} message={message} onOpenFile={onOpenFile} />
        ) : (
          <AssistantMessage
            key={message.id}
            message={message}
            searchCount={readyDocCount}
            onOpenSource={onOpenSource}
          />
        )
      )}
    </div>
  )
}

function UserMessage({
  message,
  onOpenFile,
}: {
  message: ChatMessage
  onOpenFile: (doc: LibraryDoc) => void
}) {
  const attachments = message.attachments ?? []
  return (
    <div className="flex flex-col items-end gap-2">
      {attachments.length > 0 && (
        <div role="list" aria-label="Attached files" className="flex max-w-[85%] flex-wrap justify-end gap-2">
          {attachments.map((doc) => (
            <div role="listitem" key={doc.id}>
              <AttachmentCard doc={doc} onOpen={() => onOpenFile(doc)} />
            </div>
          ))}
        </div>
      )}
      <div className="max-w-[85%] rounded-2xl rounded-br-md border border-tile-green-line bg-tile-green px-4 py-2.5 font-sans text-[15px] leading-6 whitespace-pre-wrap">
        {message.content}
      </div>
    </div>
  )
}

function AssistantMessage({
  message,
  searchCount,
  onOpenSource,
}: {
  message: ChatMessage
  searchCount: number
  onOpenSource: (source: Source) => void
}) {
  const { status, content, sources } = message

  return (
    <div className="flex gap-3">
      <LogoMark className="mt-0.5 size-6 shrink-0" />
      <div className="min-w-0 flex-1">
        {status === "searching" && (
          <p className="flex h-6 items-center gap-2 text-[13px] text-muted-foreground">
            <Spinner className="size-3.5" aria-label="Searching" />
            {searchCount
              ? `Searching ${searchCount} ${searchCount === 1 ? "document" : "documents"}…`
              : "Thinking…"}
          </p>
        )}

        {content && (
          <Markdown
            content={content}
            className={cn("prose-chat max-w-[68ch]", status === "streaming" && "is-streaming")}
            sources={sources}
            onOpenSource={onOpenSource}
          />
        )}

        {status === "error" && (
          <p className="text-sm text-destructive">
            {message.error ?? "The answer didn't come through."} Try sending your question again.
          </p>
        )}

        {sources && sources.length > 0 && <Sources sources={sources} onOpen={onOpenSource} />}

        {(status === "done" || status === "stopped") && (
          <div className="mt-3 flex items-center gap-2">
            {content && <CopyButton text={content} />}
            {status === "stopped" && <span className="text-xs text-muted-foreground">Stopped</span>}
          </div>
        )}
      </div>
    </div>
  )
}

/** The files and pages the answer cited, numbered like the [n] markers in it. */
function Sources({ sources, onOpen }: { sources: Source[]; onOpen: (source: Source) => void }) {
  return (
    <div className="mt-4">
      <p className="mb-2 text-xs text-muted-foreground">Sources</p>
      <div className="flex flex-wrap gap-2">
        {sources.map((source) => (
          <Tooltip key={source.n}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onOpen(source)}
                className="flex max-w-64 items-center gap-2 rounded-lg border bg-card py-1 pr-2.5 pl-1 text-xs transition-colors hover:border-line-strong focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                <span className="w-4 shrink-0 text-center font-medium text-muted-foreground tabular-nums">{source.n}</span>
                <FileTile kind={source.kind} name={source.docName} className="size-6 text-[7px] shadow-none" />
                <span className="truncate">{source.docName}</span>
                {source.page !== undefined && (
                  <span className="shrink-0 text-muted-foreground">p. {source.page}</span>
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs font-sans text-[13px] leading-snug">
              {source.excerpt}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </div>
  )
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          className="text-muted-foreground"
          aria-label={copied ? "Copied" : "Copy answer"}
          onClick={async () => {
            await navigator.clipboard.writeText(text)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{copied ? "Copied" : "Copy answer"}</TooltipContent>
    </Tooltip>
  )
}
