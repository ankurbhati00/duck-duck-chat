"use client"

import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

import { fetchModels } from "@/lib/api"
import { DEFAULT_MODEL, FREE_MODELS, PAID_MODELS, pickDefaultModel } from "@/lib/openrouter"
import type { ModelOption } from "@/lib/types"

type ModelStore = {
  /** The OpenRouter model that answers questions, e.g. "z-ai/glm-5.3:free". Saved in this browser. */
  model: string
  /** Models to pick from: a built-in list of free ones until OpenRouter's current one loads. */
  models: ModelOption[]
  setModel: (model: string) => void
  /**
   * Swaps in OpenRouter's current free models (keeping the built-in list if
   * that fails), plus the paid ones for the admin.
   */
  loadModels: (options: { includePaid: boolean }) => Promise<void>
}

export const useModelStore = create<ModelStore>()(
  persist(
    (set, get) => ({
      model: DEFAULT_MODEL,
      models: FREE_MODELS,
      setModel: (model) => set({ model }),
      loadModels: async ({ includePaid }) => {
        const free = await fetchModels().catch(() => [])
        const list = [...(includePaid ? PAID_MODELS : []), ...(free.length ? free : FREE_MODELS)]
        // A model that's no longer offered (no longer free, or paid for a non-admin) is swapped for a good default.
        const { model } = get()
        set({ models: list, model: list.some((m) => m.id === model) ? model : pickDefaultModel(list) })
      },
    }),
    {
      name: "ddc-settings",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ model: state.model }),
      // Version 1 saved a whole settings form here, including an OpenRouter key.
      // Keep just the model; saving the result also wipes the key from the browser.
      migrate: (saved) => ({
        model: (saved as { settings?: { model?: string } } | undefined)?.settings?.model ?? DEFAULT_MODEL,
      }),
      // The server renders the default model, so the saved one loads after
      // hydrating (see ChatApp) to keep the first render identical.
      skipHydration: true,
    }
  )
)

/** The chosen model's display name, or its ID when it isn't in the list. */
export const selectModelName = (s: ModelStore) => s.models.find((m) => m.id === s.model)?.name ?? s.model
