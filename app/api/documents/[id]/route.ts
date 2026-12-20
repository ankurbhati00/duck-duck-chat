import { and, eq } from "drizzle-orm"

import { requireUser } from "@/lib/auth/current-user"
import { db } from "@/lib/db"
import { documents } from "@/lib/db/schema"

/**
 * GET /api/documents/:id: the text the server read out of one of your files,
 * for previewing a file this browser no longer has (an earlier visit, or the demo's sample).
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const { id } = await ctx.params

  const [doc] = await db
    .select({ text: documents.text })
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, user.id)))
  if (!doc) return Response.json({ error: "That file isn't in your documents." }, { status: 404 })

  return new Response(doc.text ?? "", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
  })
}

/** DELETE /api/documents/:id: remove one of your files. Its passages are deleted with it. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const { id } = await ctx.params

  await db.delete(documents).where(and(eq(documents.id, id), eq(documents.userId, user.id)))
  return new Response(null, { status: 204 })
}
