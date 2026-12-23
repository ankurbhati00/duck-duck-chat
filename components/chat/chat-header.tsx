"use client"

import { MoonIcon, SunIcon } from "lucide-react"

import { Wordmark } from "@/components/chat/brand"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { selectActiveChat, useChatStore } from "@/lib/stores/chat-store"
import { toggleTheme } from "@/lib/theme"
import { cn } from "@/lib/utils"

export function ChatHeader() {
  const title = useChatStore((s) => selectActiveChat(s)?.title ?? "New chat")
  const { open } = useSidebar()
  // The open sidebar shows the logo itself. On phones the sidebar is a drawer, so the logo stays here.
  const logo = open && "md:hidden"

  return (
    <header className="flex h-13 shrink-0 items-center gap-2 border-b px-3">
      <SidebarTrigger />
      <Wordmark className={cn("ml-1", logo)} />
      <Separator orientation="vertical" className={cn("mx-1.5 data-vertical:h-4 data-vertical:self-center", logo)} />
      <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h1>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" onClick={toggleTheme} aria-label="Switch light or dark theme">
            <MoonIcon className="dark:hidden" />
            <SunIcon className="hidden dark:block" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Switch theme</TooltipContent>
      </Tooltip>
    </header>
  )
}
