"use client"

import { useState, type ReactNode } from "react"
import { ChevronDownIcon, PlusIcon, SquarePenIcon, Trash2Icon } from "lucide-react"
import { useShallow } from "zustand/react/shallow"

import { FileTile, Wordmark } from "@/components/chat/brand"
import { focusComposer } from "@/components/chat/composer"
import { UserMenu } from "@/components/chat/user-menu"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatBytes } from "@/lib/files"
import { useChatStore } from "@/lib/stores/chat-store"
import type { LibraryDoc } from "@/lib/types"
import { cn, groupChatsByDate } from "@/lib/utils"

/**
 * A row's text runs to the edge until the row is pointed at or focused, when
 * it makes room for the delete button. On phones that button always shows.
 */
const rowClass =
  "font-sans text-[13px] transition-colors md:group-has-data-[sidebar=menu-action]/menu-item:pr-2 md:group-focus-within/menu-item:pr-8! md:group-hover/menu-item:pr-8!"

/** The left panel: new chat, saved chats by date, then the person's documents and account. */
export function AppSidebar() {
  const newChat = useChatStore((s) => s.newChat)
  const closeOnMobile = useCloseOnMobile()

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="gap-2 pt-0">
        {/* As tall as the chat's header, so the logo lines up with its title. */}
        <div className="flex h-13 items-center px-1.5">
          <Wordmark />
        </div>
        <Button
          variant="pop"
          size="lg"
          className="w-full"
          onClick={() => {
            newChat()
            closeOnMobile()
            focusComposer()
          }}
        >
          <SquarePenIcon data-icon="inline-start" />
          New chat
        </Button>
      </SidebarHeader>

      <SidebarContent className="pt-1">
        <ChatList />
      </SidebarContent>

      <SidebarFooter>
        <DocumentShelf />
        <UserMenu />
      </SidebarFooter>
    </Sidebar>
  )
}

/** Closes the drawer the sidebar becomes on phones. Does nothing on wider screens. */
function useCloseOnMobile() {
  const { isMobile, setOpenMobile } = useSidebar()
  return () => {
    if (isMobile) setOpenMobile(false)
  }
}

function ChatList() {
  const { chats, activeChatId, loaded, selectChat, deleteChat } = useChatStore(
    useShallow((s) => ({
      chats: s.chats,
      activeChatId: s.activeChatId,
      loaded: s.loaded,
      selectChat: s.selectChat,
      deleteChat: s.deleteChat,
    }))
  )
  const closeOnMobile = useCloseOnMobile()

  if (chats.length === 0) {
    return loaded ? (
      <p className="px-4 py-2 font-sans text-[13px] text-muted-foreground">Your chats will show up here.</p>
    ) : (
      <div role="status" aria-label="Loading your chats" className="flex flex-col gap-4 px-4 py-3">
        {["w-4/5", "w-3/5", "w-11/12", "w-2/3"].map((width) => (
          <Skeleton key={width} className={cn("h-3.5 bg-sidebar-accent", width)} />
        ))}
      </div>
    )
  }

  return (
    <nav aria-label="Chats">
      {groupChatsByDate(chats).map((section) => (
        <SidebarGroup key={section.label} className="py-1">
          <SidebarGroupLabel asChild className="h-7 text-[11px] text-muted-foreground">
            <h2>{section.label}</h2>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {section.chats.map((chat) => (
                <SidebarMenuItem key={chat.id}>
                  <SidebarMenuButton
                    isActive={chat.id === activeChatId}
                    aria-current={chat.id === activeChatId ? "page" : undefined}
                    title={chat.title}
                    onClick={() => {
                      selectChat(chat.id)
                      closeOnMobile()
                    }}
                    className={cn(
                      rowClass,
                      "data-active:bg-tile-green data-active:text-foreground data-active:hover:bg-tile-green data-active:ring-1 data-active:ring-tile-green-line data-active:ring-inset"
                    )}
                  >
                    <span>{chat.title}</span>
                  </SidebarMenuButton>
                  <DeleteAction label={`Delete chat: ${chat.title}`} onClick={() => deleteChat(chat.id)} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </nav>
  )
}

/**
 * The person's files, kept in a card under the chats. A long list scrolls
 * inside the card, so files never push the chats away. Folded, the card shows
 * its newest files as a small stack.
 */
function DocumentShelf() {
  const { docs, chooseFiles, removeDoc, openFile } = useChatStore(
    useShallow((s) => ({
      docs: s.docs,
      chooseFiles: s.chooseFiles,
      removeDoc: s.removeDoc,
      openFile: s.openFile,
    }))
  )
  const [open, setOpen] = useState(true)
  const closeOnMobile = useCloseOnMobile()
  // Newest first, so a file that was just added is in view.
  const newestFirst = docs.toReversed()

  const addButton = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Add documents"
          onClick={() => {
            setOpen(true)
            chooseFiles("library")
          }}
        >
          <PlusIcon />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="right">Add documents</TooltipContent>
    </Tooltip>
  )

  if (docs.length === 0) {
    return (
      <ShelfCard>
        <div className="flex items-center justify-between p-1 pl-2.5">
          <h2 className="text-xs font-medium">Documents</h2>
          {addButton}
        </div>
      </ShelfCard>
    )
  }

  return (
    <ShelfCard>
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="flex items-center gap-1 p-1">
          <h2 className="min-w-0 flex-1">
            <CollapsibleTrigger className="group/shelf flex h-7 w-full items-center gap-1.5 rounded-md px-1.5 text-xs font-medium outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring">
              <ChevronDownIcon className="size-3.5 text-muted-foreground transition-transform group-data-[state=closed]/shelf:-rotate-90 motion-reduce:transition-none" />
              Documents
              <span className="text-muted-foreground tabular-nums">{docs.length}</span>
              {!open && (
                <span className="ml-auto flex -space-x-2">
                  {newestFirst.slice(0, 3).map((doc) => (
                    <FileTile
                      key={doc.id}
                      kind={doc.kind}
                      name=""
                      className="size-4.5 rounded-[5px] odd:-rotate-6 even:rotate-6"
                    />
                  ))}
                </span>
              )}
            </CollapsibleTrigger>
          </h2>
          {addButton}
        </div>
        <CollapsibleContent className="max-h-[min(10.5rem,30svh)] overflow-y-auto px-1 pb-1">
          <SidebarMenu>
            {newestFirst.map((doc) => (
              <SidebarMenuItem key={doc.id}>
                <SidebarMenuButton
                  title={doc.name}
                  onClick={() => {
                    openFile(doc)
                    closeOnMobile()
                  }}
                  className={cn(rowClass, "h-auto gap-2.5 px-1.5 py-1.5")}
                >
                  <FileTile kind={doc.kind} name={doc.name} className="font-mono" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate leading-4.5">{doc.name}</span>
                    <DocStatus doc={doc} />
                  </span>
                </SidebarMenuButton>
                <DeleteAction label={`Remove ${doc.name}`} onClick={() => removeDoc(doc.id)} />
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </CollapsibleContent>
      </Collapsible>
    </ShelfCard>
  )
}

function ShelfCard({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Documents" className="rounded-xl border bg-card">
      {children}
    </section>
  )
}

/** The bin at the end of a row, shown when the row is pointed at or focused. */
function DeleteAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <SidebarMenuAction
      showOnHover
      onClick={onClick}
      aria-label={label}
      className="top-1/2! right-1.5 -translate-y-1/2 text-muted-foreground hover:text-destructive"
    >
      <Trash2Icon className="size-3.5!" />
    </SidebarMenuAction>
  )
}

function DocStatus({ doc }: { doc: LibraryDoc }) {
  if (doc.status === "reading") {
    return (
      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Spinner className="size-3" aria-label="Reading" />
        Reading…
      </span>
    )
  }
  if (doc.status === "error") {
    return <span className="text-[11px] text-destructive">{doc.error ?? "Couldn't read this file"}</span>
  }
  return (
    <span className="truncate text-[11px] text-muted-foreground tabular-nums">
      {doc.preview?.meta ?? formatBytes(doc.size)}
    </span>
  )
}
