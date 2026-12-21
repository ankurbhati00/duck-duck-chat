import { cacheLife } from "next/cache"

import { requireUser } from "@/lib/auth/current-user"
import { isFreeModelId } from "@/lib/openrouter"
import type { ModelOption } from "@/lib/types"

/**
 * GET /api/models: OpenRouter's current free models, with only what the
 * picker shows. OpenRouter lists every model with prices and limits (about
 * 1 MB), so the server reads it at most once an hour and sends about 1 KB.
 */
export async function GET() {
  const user = await requireUser()
  if (user instanceof Response) return user

  try {
    return Response.json(await freeModels())
  } catch {
    return Response.json({ error: "Couldn't load the model list" }, { status: 502 })
  }
}

type OpenRouterModel = { id: string; name?: string }

/** Loads OpenRouter's free models. The endpoint is public, no key needed. */
async function freeModels(): Promise<ModelOption[]> {
  "use cache"
  cacheLife("hours")

  const res = await fetch("https://openrouter.ai/api/v1/models")
  if (!res.ok) throw new Error(`OpenRouter answered ${res.status}`)
  const { data } = (await res.json()) as { data: OpenRouterModel[] }
  return data
    .filter((m) => isFreeModelId(m.id))
    .map((m) => ({
      id: m.id,
      // Names look like "DeepSeek: DeepSeek V3 0324 (free)".
      name: (m.name ?? m.id).replace(/^[^:]+:\s*/, "").replace(/\s*\(free\)\s*$/i, "").trim(),
      tag: /\br1\b|reason|think/i.test(m.id) ? "Reasoning" : undefined,
    }))
    .sort((a, b) => {
      // DeepSeek first, then alphabetical.
      const rank = (m: ModelOption) => (m.id.startsWith("deepseek/") ? 0 : 1)
      return rank(a) - rank(b) || a.name.localeCompare(b.name)
    })
}
