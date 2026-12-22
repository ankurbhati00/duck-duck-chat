"use client"

import { useRef, useState, useTransition } from "react"
import Link from "next/link"
import { ChevronsUpDownIcon, LogOutIcon, Trash2Icon, UserPlusIcon } from "lucide-react"

import { useAccount } from "@/components/account-provider"
import { DeleteAccountDialog } from "@/components/chat/delete-account-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar"
import { Spinner } from "@/components/ui/spinner"
import { signOutAction } from "@/lib/auth/actions"
import type { Account } from "@/lib/types"

const TIER_LABEL = { admin: "Admin", user: "Free account", guest: "Demo guest" } as const

/** A round picture of the person: their Google photo, or their initial on a pastel tile. */
function Avatar({ account }: { account: Account }) {
  if (account.image) {
    // A Google profile photo; next/image would need the host configured for no gain here.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={account.image} alt="" referrerPolicy="no-referrer" className="size-8 shrink-0 rounded-full border border-tile-stroke" />
  }
  const initial = (account.name ?? account.email ?? "?").trim().charAt(0).toUpperCase()
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-full border-[1.3px] border-tile-stroke bg-tile-word text-xs font-bold text-foreground shadow-pop-sm"
    >
      {initial}
    </span>
  )
}

/** The sidebar's footer: who's signed in, signing out, and deleting the account. */
export function UserMenu() {
  const account = useAccount()
  const [signingOut, startSignOut] = useTransition()
  const [deleting, setDeleting] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const name = account.name ?? (account.tier === "guest" ? "Guest" : account.email)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton ref={menuButton} size="lg" className="h-auto gap-2.5 py-1.5" aria-label="Account menu">
              <Avatar account={account} />
              <span className="flex min-w-0 flex-1 flex-col text-left">
                <span className="truncate text-[13px] leading-5 font-medium">{name}</span>
                <span className="truncate text-[11px] text-muted-foreground">
                  {account.tier === "guest" ? TIER_LABEL.guest : (account.email ?? TIER_LABEL[account.tier])}
                </span>
              </span>
              <ChevronsUpDownIcon className="size-4 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
            <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
              <span className="truncate text-sm font-medium text-foreground">{name}</span>
              <span className="text-xs text-muted-foreground">{TIER_LABEL[account.tier]}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {account.tier === "guest" && (
              <DropdownMenuItem asChild>
                <Link href="/signup">
                  <UserPlusIcon />
                  Create a free account
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={signingOut}
              onSelect={(event) => {
                event.preventDefault()
                startSignOut(() => signOutAction())
              }}
            >
              {signingOut ? <Spinner /> : <LogOutIcon />}
              {account.tier === "guest" ? "Leave the demo" : "Sign out"}
            </DropdownMenuItem>
            {/* Guests are deleted on their own after a day; the admin account is managed with `pnpm db:seed`. */}
            {account.tier === "user" && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                  <Trash2Icon />
                  Delete account
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {account.tier === "user" && (
          <DeleteAccountDialog
            open={deleting}
            onOpenChange={setDeleting}
            // The dialog has no trigger of its own: send focus back to the account menu.
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              menuButton.current?.focus()
            }}
          />
        )}
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
