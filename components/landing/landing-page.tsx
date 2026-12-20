import Link from "next/link"

import { DemoButton, GoogleButton } from "@/components/auth/sign-in-options"
import { Wordmark } from "@/components/chat/brand"
import { AnswerPreview } from "@/components/landing/answer-preview"
import { ThemeToggle } from "@/components/theme-toggle"
import { AUTHOR } from "@/lib/constants"

export function LandingPage({ googleEnabled }: { googleEnabled: boolean }) {
  return (
    <div className="min-h-svh">
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Wordmark />
        <span className="flex-1" />
        <ThemeToggle />
        <Link
          href="/login"
          className="rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          Sign in
        </Link>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20 lg:pb-28">
          <div>
            <h1 className="max-w-[16ch] font-heading text-[2.5rem] leading-[1.05] font-bold tracking-[-0.04em] text-balance sm:text-[3.4rem]">
              Ask your files anything. Every answer shows its page.
            </h1>
            <p className="mt-6 max-w-[48ch] text-[17px] leading-relaxed text-secondary-foreground">
              Upload a contract, a resume or your lecture notes and ask about them in plain words. Every answer cites
              the page it came from, so you can open it and check.
            </p>

            <div className="mt-9 flex flex-wrap items-start gap-3">
              <DemoButton />
              {googleEnabled && <GoogleButton />}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              The demo needs no account and comes with a quick-commerce sales report to ask about.{" "}
              <Link href="/signup" className="font-medium text-foreground underline underline-offset-4">
                Sign up with email
              </Link>{" "}
              to keep your files.
            </p>
          </div>

          <AnswerPreview />
        </section>

        {/* Closing call to action */}
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="flex flex-col items-start gap-6 rounded-2xl border-[1.5px] border-tile-stroke bg-tile-green p-8 shadow-pop sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div>
              <h2 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">See it answer in under a minute</h2>
              <p className="mt-2 text-[15px] text-secondary-foreground">
                The demo opens with a fictional grocery delivery company&apos;s yearly sales and revenue report. Ask it
                which city ordered the most.
              </p>
            </div>
            <DemoButton className="shrink-0" />
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-8 text-sm text-muted-foreground sm:px-6">
          <Wordmark />
          {AUTHOR.name && <span>Built by {AUTHOR.name}</span>}
          <span className="flex-1" />
          {AUTHOR.github && (
            <a href={AUTHOR.github} className="hover:text-foreground hover:underline" target="_blank" rel="noreferrer">
              GitHub
            </a>
          )}
          {AUTHOR.linkedin && (
            <a href={AUTHOR.linkedin} className="hover:text-foreground hover:underline" target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          )}
        </div>
      </footer>
    </div>
  )
}
