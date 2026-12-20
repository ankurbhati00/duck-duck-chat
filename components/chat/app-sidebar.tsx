"use client"

import { PlusIcon, SquarePenIcon, Trash2Icon, XIcon } from "lucide-react"
import { useShallow } from "zustand/react/shallow"

import { FileTile } from "@/components/chat/brand"
import { focusComposer } from "@/components/chat/composer"
import { UserMenu } from "@/components/chat/user-menu"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatBytes } from "@/lib/files"
import { useChatStore } from "@/lib/stores/chat-store"
import type { LibraryDoc } from "@/lib/types"

export function AppSidebar() {
  const { docs, chats, activeChatId } = useChatStore(
    useShallow((s) => ({ docs: s.docs, chats: s.chats, activeChatId: s.activeChatId }))
  )
  const actions = useChatStore(
    useShallow((s) => ({
      newChat: s.newChat,
      selectChat: s.selectChat,
      deleteChat: s.deleteChat,
      chooseFiles: s.chooseFiles,
      removeDoc: s.removeDoc,
      openFile: s.openFile,
    }))
  )
  const { isMobile, setOpenMobile } = useSidebar()
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="gap-3 pt-3">
        <Button
          variant="outline"
          className="w-full justify-start border-line-strong bg-transparent dark:bg-transparent"
          onClick={() => {
            actions.newChat()
            closeOnMobile()
            focusComposer()
          }}
        >
          <SquarePenIcon data-icon="inline-start" />
          New chat
        </Button>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            Documents
            {docs.length > 0 && <span className="ml-1.5 tabular-nums">{docs.length}</span>}
          </SidebarGroupLabel>
          <Tooltip>
            <TooltipTrigger asChild>
              <SidebarGroupAction onClick={() => actions.chooseFiles("library")} aria-label="Add documents">
                <PlusIcon />
              </SidebarGroupAction>
            </TooltipTrigger>
            <TooltipContent side="right">Add documents</TooltipContent>
          </Tooltip>
          <SidebarGroupContent>
            {docs.length === 0 ? (
              <p className="px-2 text-xs text-muted-foreground">Your files will show up here.</p>
            ) : (
              <SidebarMenu>
                {docs.map((doc) => (
                  <SidebarMenuItem key={doc.id}>
                    <SidebarMenuButton
                      size="lg"
                      title={doc.name}
                      onClick={() => {
                        actions.openFile(doc)
                        closeOnMobile()
                      }}
                      className="h-auto gap-2.5 py-1.5"
                    >
                      <FileTile kind={doc.kind} name={doc.name} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[13px] leading-5">{doc.name}</span>
                        <DocStatus doc={doc} />
                      </span>
                    </SidebarMenuButton>
                    <SidebarMenuAction
                      showOnHover
                      onClick={() => actions.removeDoc(doc.id)}
                      aria-label={`Remove ${doc.name}`}
                      className="top-1/2! -translate-y-1/2"
                    >
                      <XIcon />
                    </SidebarMenuAction>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Chats</SidebarGroupLabel>
          <SidebarGroupContent>
            {chats.length === 0 ? (
              <p className="px-2 text-xs text-muted-foreground">Your chats will show up here.</p>
            ) : (
              <SidebarMenu>
                {chats.map((chat) => (
                  <SidebarMenuItem key={chat.id}>
                    <SidebarMenuButton
                      isActive={chat.id === activeChatId}
                      onClick={() => {
                        actions.selectChat(chat.id)
                        closeOnMobile()
                      }}
                      className="data-active:bg-tile-green data-active:text-foreground data-active:ring-1 data-active:ring-tile-green-line data-active:ring-inset"
                    >
                      <span>{chat.title}</span>
                    </SidebarMenuButton>
                    <SidebarMenuAction
                      showOnHover
                      onClick={() => actions.deleteChat(chat.id)}
                      aria-label={`Delete chat: ${chat.title}`}
                    >
                      <Trash2Icon />
                    </SidebarMenuAction>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <UserMenu />
      </SidebarFooter>
    </Sidebar>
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
