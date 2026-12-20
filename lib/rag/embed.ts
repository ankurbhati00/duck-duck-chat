import "server-only"

import { embed, embedMany } from "ai"

import { openRouter } from "@/lib/rag/openrouter"

/** The free OpenRouter model that turns text into embeddings. Chosen here, not in Settings. */
export const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL ?? "nvidia/nemotron-3.5-embed-1b:free"

/**
 * Chunks per request. The OpenRouter provider doesn't split big lists on its
 * own, so they're sent in groups: big enough for few requests (free rate
 * limits), small enough that a long document doesn't exceed the request size.
 */
const BATCH_SIZE = 32

const model = openRouter.textEmbeddingModel(EMBEDDING_MODEL)

/** How many requests embedTexts makes for this many texts. Charge them before calling it. */
export function embeddingRequestCount(texts: number) {
  return Math.ceil(texts / BATCH_SIZE)
}

/**
 * Step 3 of the pipeline: turn each chunk into an embedding, a list of numbers
 * that captures what the text means. Texts with similar meaning get similar numbers.
 * Questions are embedded with the same model, so they can be compared with the chunks.
 */
export async function embedTexts(
  texts: string[],
  options: { abortSignal?: AbortSignal; maxRetries?: number } = {}
): Promise<number[][]> {
  const embeddings: number[][] = []

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    // embedMany keeps the order of `values` and retries rate-limited requests.
    const result = await embedMany({ model, values: texts.slice(i, i + BATCH_SIZE), ...options })
    embeddings.push(...result.embeddings)
  }

  return embeddings
}

/** Embeds a question with the same model as the chunks, so the two can be compared. */
export async function embedQuestion(question: string): Promise<number[]> {
  const { embedding } = await embed({ model, value: question })
  return embedding
}
