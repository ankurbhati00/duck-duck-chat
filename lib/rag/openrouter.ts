import "server-only"

import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { APICallError, RetryError } from "ai"

const baseURL = process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1"

/**
 * OpenRouter models for the Vercel AI SDK. Requests use the server's own key,
 * OPENROUTER_API_KEY in .env.local, which the provider reads by itself.
 * People using the app never see or enter a key.
 *
 * Always pass models from here to AI SDK functions: a plain "provider/model"
 * string would send the request to Vercel's AI Gateway instead.
 */
export const openRouter = createOpenRouter({ baseURL, compatibility: "strict" })

/** Whether the server has a key to call OpenRouter with. */
export function hasApiKey() {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim())
}

export const MISSING_KEY_MESSAGE =
  "The server has no OpenRouter key yet. Add OPENROUTER_API_KEY to .env.local, then restart the app."

/**
 * Turns an OpenRouter failure into a sentence for the person using the app, or null if it wasn't one.
 * Pass `chatModel: true` when the failing model is the one picked in the chat.
 */
export function describeOpenRouterError(error: unknown, { chatModel = false } = {}): string | null {
  // When retries run out, the AI SDK wraps the last failure in a RetryError.
  const cause = RetryError.isInstance(error) ? error.lastError : error
  if (!APICallError.isInstance(cause)) return null

  if (cause.statusCode === 401) return "OpenRouter didn't accept the server's key. Check OPENROUTER_API_KEY in .env.local."
  // 402: out of credits. 403 can also mean a key passed its credit limit.
  if (cause.statusCode === 402 || (cause.statusCode === 403 && /limit/i.test(cause.message))) {
    return "The app has reached its spending limit for now. Try again later."
  }
  if (cause.statusCode === 429) {
    // A 429 means either the key used up its free requests for the day,
    // or the free model is overloaded for everyone and will be back soon.
    if (cause.message.includes("per-day")) {
      return "Today's requests are used up. Try again tomorrow."
    }
    return chatModel
      ? "This model is busy right now. Wait a minute, or pick another model."
      : "OpenRouter is busy right now. Wait a minute and try again."
  }
  return `OpenRouter couldn't do this: ${cause.message}`
}
