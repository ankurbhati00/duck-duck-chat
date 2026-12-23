"use client"

import { useEffect, useRef, useState, type DragEvent } from "react"
import { PaperclipIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"

import { AccountProvider } from "@/components/account-provider"
import { AppSidebar } from "@/components/chat/app-sidebar"
import { ChatHeader } from "@/components/chat/chat-header"
import { Composer } from "@/components/chat/composer"
import { DemoBanner } from "@/components/chat/demo-banner"
import { EmptyState } from "@/components/chat/empty-state"
import { FilePreviewDialog } from "@/components/chat/file-preview-dialog"
import { MessageList } from "@/components/chat/message-list"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { formatBytes } from "@/lib/files"
import { CHAT_PARAM, selectMessages, useChatStore } from "@/lib/stores/chat-store"
import { useModelStore } from "@/lib/stores/model-store"
import type { Account } from "@/lib/types"

function hasFiles(event: DragEvent) {
  return event.dataTransfer.types.includes("Files")
}

/** The page layout for a signed-in person. State lives in the zustand stores under lib/stores. */
export function ChatApp({ account }: { account: Account }) {
  const messages = useChatStore(selectMessages)
  const activeChatId = useChatStore((s) => s.activeChatId)
  const loaded = useChatStore((s) => s.loaded)
  const addFiles = useChatStore((s) => s.addFiles)
  const [dragging, setDragging] = useState(false)
  // Read on the server too, so a reload shows a blank page, not the empty state, while its chat loads.
  const chatInUrl = useSearchParams().get(CHAT_PARAM)

  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const messageCount = useRef(0)
  const dragDepth = useRef(0)

  // On start: load the saved model (after hydration, so the first render
  // matches the server's), then the models this person may use, their stored
  // files and chats, and what's left of their allowance.
  const includePaid = account.tier === "admin"
  useEffect(() => {
    async function loadModel() {
      await useModelStore.persist.rehydrate()
      await useModelStore.getState().loadModels({ includePaid })
    }
    void loadModel()
    const chat = useChatStore.getState()
    void chat.loadSaved()
    void chat.refreshUsage()
  }, [includePaid])

  // Signing out and in again doesn't reload the page, so forget this person's
  // chats and files when they leave it: the next account starts fresh.
  useEffect(() => () => useChatStore.getState().reset(), [])

  useEffect(() => {
    useChatStore.setState({ maxFileBytes: account.maxFileBytes })
  }, [account.maxFileBytes])

  // Keep the open chat in the address bar, so a reload lands on it. Only once
  // saved chats have loaded: before that, the address names the chat to reopen.
  useEffect(() => {
    if (!loaded) return
    const url = new URL(window.location.href)
    if (activeChatId) url.searchParams.set(CHAT_PARAM, activeChatId)
    else url.searchParams.delete(CHAT_PARAM)
    if (url.href !== window.location.href) window.history.replaceState(null, "", url)
  }, [activeChatId, loaded])

  // Follow the answer as it streams, unless the reader has scrolled up.
  // A new message always scrolls into view. An empty chat starts at the top.
  useEffect(() => {
    const el = scrollRef.current
    if (messages.length > messageCount.current) stickToBottom.current = true
    messageCount.current = messages.length
    if (!el) return
    if (messages.length === 0) el.scrollTop = 0
    else if (stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const dropHandlers = {
    onDragEnter: (event: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      dragDepth.current += 1
      setDragging(true)
    },
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (hasFiles(event)) event.preventDefault()
    },
    onDragLeave: (event: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(event)) return
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setDragging(false)
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      addFiles(Array.from(event.dataTransfer.files), "composer")
    },
  }

  return (
    <AccountProvider account={account}>
      <SidebarProvider className="h-svh" {...dropHandlers}>
        <AppSidebar />

        <SidebarInset className="min-h-0 overflow-hidden">
          <ChatHeader />
          {account.tier === "guest" && <DemoBanner />}

          <div
            ref={scrollRef}
            onScroll={(event) => {
              const el = event.currentTarget
              stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
            }}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto"
          >
            {messages.length > 0 ? <MessageList /> : chatInUrl && !loaded ? null : <EmptyState />}
          </div>

          <div className="mx-auto w-full max-w-2xl px-3 pb-3 sm:px-6 sm:pb-4">
            <Composer />
          </div>
        </SidebarInset>

        <FilePreviewDialog />

        {dragging && (
          <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-sidebar/75 p-6 backdrop-blur-[2px]">
            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-pop-border bg-card px-12 py-10 text-center shadow-pop">
              <PaperclipIcon className="size-6" />
              <p className="text-sm font-semibold">Drop to attach</p>
              <p className="text-xs text-muted-foreground">
                PDF, Word or text files, up to {formatBytes(account.maxFileBytes)} each
              </p>
            </div>
          </div>
        )}
      </SidebarProvider>
    </AccountProvider>
  )
}
