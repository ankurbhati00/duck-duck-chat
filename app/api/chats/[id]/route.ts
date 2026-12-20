import { requireUser } from "@/lib/auth/current-user"
import { deleteChat } from "@/lib/chats"

/** DELETE /api/chats/:id: delete one of your chats and its messages. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/chats/[id]">) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const { id } = await ctx.params

  await deleteChat(id, user.id)
  return new Response(null, { status: 204 })
}
