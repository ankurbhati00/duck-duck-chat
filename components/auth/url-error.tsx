"use client"

import { useSearchParams } from "next/navigation"

import { messageFor } from "@/lib/auth/messages"

/** The reason a Google sign-in failed: NextAuth sends the browser back here with ?error=... */
export function UrlError() {
  const error = useSearchParams().get("error")
  if (!error) return null
  return (
    <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {messageFor(error)}
    </p>
  )
}
