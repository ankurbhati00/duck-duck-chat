"use client"

import { createContext, use, type ReactNode } from "react"

import type { Account } from "@/lib/types"

const AccountContext = createContext<Account | null>(null)

/** Makes the signed-in person available to the chat's client components. */
export function AccountProvider({ account, children }: { account: Account; children: ReactNode }) {
  return <AccountContext value={account}>{children}</AccountContext>
}

/** The signed-in person. Only used inside the chat app, which always has one. */
export function useAccount() {
  const account = use(AccountContext)
  if (!account) throw new Error("useAccount must be used inside AccountProvider")
  return account
}
