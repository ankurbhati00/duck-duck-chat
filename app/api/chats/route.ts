import { requireUser } from "@/lib/auth/current-user"
import { listChats } from "@/lib/chats"

/** GET /api/chats: the signed-in person's saved chats, newest first, with their messages. */
export async function GET() {
  const user = await requireUser()
  if (user instanceof Response) return user

  return Response.json(await listChats(user.id))
}
