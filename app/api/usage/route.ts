import { requireUser } from "@/lib/auth/current-user"
import { usageFor } from "@/lib/limits"

/** GET /api/usage: what's left of the signed-in person's questions and uploads. */
export async function GET() {
  const user = await requireUser()
  if (user instanceof Response) return user
  return Response.json(await usageFor(user))
}
