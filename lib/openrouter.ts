import type { ModelOption } from "@/lib/types"

export const DEFAULT_MODEL = "z-ai/glm-5.3:free"

/**
 * Free models as of December 2026, used until the live list loads.
 * OpenRouter changes its free line-up often (DeepSeek's free models were
 * withdrawn), so the app loads the current list each time it opens.
 */
export const FREE_MODELS: ModelOption[] = [
  { id: DEFAULT_MODEL, name: "GLM 5.3" },
  { id: "google/gemma-4-31b-it:free", name: "Gemma 4 31B" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron 3 Ultra" },
  { id: "nvidia/nemotron-3.5-super-vl:free", name: "Nemotron 3.5 Super VL" },
  { id: "prime-intellect/intellect-4:free", name: "INTELLECT-4" },
  { id: "google/gemma-4-26b-a4b-it:free", name: "Gemma 4 26B A4B" },
  { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", name: "Nemotron 3 Nano Omni", tag: "Reasoning" },
  { id: "nvidia/nemotron-3.5-lightning:free", name: "Nemotron 3.5 Lightning" },
]

/**
 * Paid models, offered only to the admin (the server checks this too).
 * Each answer costs a fraction of a cent; prices as of December 2026.
 */
export const PAID_MODELS: ModelOption[] = [
  { id: "anthropic/claude-haiku-5.5", name: "Claude Haiku 5.5", tag: "Paid" },
  { id: "z-ai/glm-5.3", name: "GLM 5.3", tag: "Paid" },
  { id: "google/gemini-3-flash-preview", name: "Gemini 3 Flash", tag: "Paid" },
  { id: "openai/gpt-5-mini", name: "GPT-5 mini", tag: "Paid" },
]

/** Makers whose free models suit general Q&A, most preferred first. */
const PREFERRED_MAKERS = ["deepseek", "z-ai", "google", "qwen", "meta-llama", "nvidia", "mistralai", "openai"]

/**
 * The model to use when the person hasn't picked one: the current default if
 * it is still free, otherwise the best-known maker's pinned model.
 */
export function pickDefaultModel(list: ModelOption[]): string {
  if (list.some((m) => m.id === DEFAULT_MODEL)) return DEFAULT_MODEL
  const pinned = list.filter((m) => !m.id.startsWith("~"))
  for (const maker of PREFERRED_MAKERS) {
    const match = pinned.find((m) => m.id.startsWith(`${maker}/`))
    if (match) return match.id
  }
  return (pinned[0] ?? list[0]).id
}

/** OpenRouter marks every free model ID with this suffix. */
export function isFreeModelId(id: string) {
  return id.trim().endsWith(":free")
}

type OpenRouterModel = {
  id: string
  name?: string
  pricing?: { prompt?: string; completion?: string }
}

/** Loads OpenRouter's current free models. The endpoint is public, no key needed. */
export async function fetchFreeModels(): Promise<ModelOption[]> {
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
