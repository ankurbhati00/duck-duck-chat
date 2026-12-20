import "server-only"

import { eq } from "drizzle-orm"
import { io } from "next/cache"
import { cache } from "react"

import { auth } from "@/auth"
import { isAdminEmail } from "@/lib/auth/admin"
import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { GUEST_LIFETIME_HOURS } from "@/lib/limits"
import type { Tier } from "@/lib/types"

export type CurrentUser = {
  id: string
  name: string | null
  email: string | null
  image: string | null
  tier: Tier
}

/** Whether a guest account is past its lifetime. Expired guests are deleted when the next demo starts. */
export function isExpiredGuest(createdAt: Date) {
  return Date.now() - createdAt.getTime() > GUEST_LIFETIME_HOURS * 60 * 60 * 1000
}

/**
 * The Data Access Layer's one way to learn who's asking: reads the session
 * cookie, then checks the user still exists, so a deleted demo guest is
 * signed out everywhere. Returns null when nobody (valid) is signed in.
 * Every API route and page calls this before touching data.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Reading the session re-signs the cookie with a random value, which can't
  // be part of a prerender: io() keeps everything below out of prerenders
  // (and does nothing during a real request).
  await io()
  const session = await auth()
  const id = session?.user?.id
  if (!id) return null

  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      image: users.image,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))
  if (!row) return null

  if (row.role === "guest") {
    if (isExpiredGuest(row.createdAt)) return null
    return { id: row.id, name: row.name, email: null, image: null, tier: "guest" }
  }
  const tier = isAdminEmail(row.email) ? "admin" : "user"
  return { id: row.id, name: row.name, email: row.email, image: row.image, tier }
})

/** For API routes: the current user, or a 401 response to send back. */
export async function requireUser(): Promise<CurrentUser | Response> {
  const user = await getCurrentUser()
  return user ?? Response.json({ error: "Sign in to use the app." }, { status: 401 })
}
