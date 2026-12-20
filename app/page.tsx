import { Suspense } from "react"

import { googleEnabled } from "@/auth"
import { ChatApp } from "@/components/chat/chat-app"
import { LandingPage } from "@/components/landing/landing-page"
import { getCurrentUser } from "@/lib/auth/current-user"
import { maxFileBytes } from "@/lib/limits"

/**
 * The home page: the chat app for someone signed in, the landing page for
 * everyone else. Reading the session happens at request time, so it streams
 * in behind Suspense (required with Cache Components).
 */
export default function Home() {
  return (
    <Suspense fallback={<div className="h-svh bg-background" />}>
      <HomeForVisitor />
    </Suspense>
  )
}

async function HomeForVisitor() {
  const user = await getCurrentUser()
  if (!user) return <LandingPage googleEnabled={googleEnabled} />

  return (
    <ChatApp
      account={{
        name: user.name,
        email: user.email,
        image: user.image,
        tier: user.tier,
        maxFileBytes: maxFileBytes(user.tier),
      }}
    />
  )
}
