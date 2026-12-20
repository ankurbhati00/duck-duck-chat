import "server-only"

import { headers } from "next/headers"

/**
 * The visitor's IP address, for the per-network limits on demos and sign-ups.
 * Hosts like Vercel and Railway set x-forwarded-for themselves; running
 * locally, every visitor counts as "local".
 */
export async function clientIp() {
  const list = await headers()
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || list.get("x-real-ip")?.trim() || "local"
}
