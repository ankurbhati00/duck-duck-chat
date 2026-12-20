import { redirect } from "next/navigation"

import { getCurrentUser } from "@/lib/auth/current-user"

/**
 * Sends people who are already signed in back to the app. Demo guests stay,
 * so they can sign in or create a real account. Render inside <Suspense>.
 */
export async function RedirectIfSignedIn() {
  const user = await getCurrentUser()
  if (user && user.tier !== "guest") redirect("/")
  return null
}
