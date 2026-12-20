import type { ReactNode } from "react"
import Link from "next/link"

import { Wordmark } from "@/components/chat/brand"
import { ThemeToggle } from "@/components/theme-toggle"

/** The frame around the sign-in and sign-up pages: the logo home, a heading, and the form on a sheet of paper. */
export function AuthShell({
  title,
  description,
  footer,
  children,
}: {
  title: string
  description: string
  footer: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Home" className="rounded-md focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none">
          <Wordmark />
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 flex-col items-center px-4 pt-[8svh] pb-16">
        <div className="w-full max-w-sm">
          <h1 className="font-heading text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>

          <div className="mt-7 flex flex-col gap-5 rounded-xl border bg-card p-5 sm:p-6" style={{ boxShadow: "var(--sheet-shadow)" }}>
            {children}
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
        </div>
      </main>
    </div>
  )
}

/** The line between "Continue with Google" and the email form. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground" role="separator">
      <span className="h-px flex-1 bg-border" />
      or with email
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
