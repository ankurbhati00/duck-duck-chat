import { streamText, type ModelMessage } from "ai"
import { after } from "next/server"
import { z } from "zod"

import { requireUser } from "@/lib/auth/current-user"
import { readChat, saveAnswer, saveQuestion, type ChatContext } from "@/lib/chats"
import { chargeQuestion, chargeRequests, LimitError } from "@/lib/limits"
import { isFreeModelId } from "@/lib/openrouter"
import { describeOpenRouterError, hasApiKey, MISSING_KEY_MESSAGE, openRouter } from "@/lib/rag/openrouter"
import { buildInstructions, citedSources, numberSources } from "@/lib/rag/prompt"
import { findRelevantPassages, type Passage } from "@/lib/rag/search"
import type { AnswerStatus, StreamEvent } from "@/lib/types"

const ChatRequest = z.object({
  /** The chat this question belongs to. A new id starts a new chat. */
  chatId: z.uuid(),
  question: z.string().trim().min(1, "Ask a question.").max(8000),
  /** Files attached to this question. They were uploaded when attached. */
  attachmentIds: z.array(z.uuid()).max(100).default([]),
  /** Free models for everyone; the admin may also pick paid ones (checked below). */
  model: z.string().trim().min(1).max(200),
})

/** Low, for focused answers that stick to the passages. */
const TEMPERATURE = 0.3

/**
 * POST /api/chat: answer a question, using stored documents when they match.
 *
 *   1. Search: embed the question and find the closest stored passages.
 *   2. Answer: save the question, then send it, the chat's recent messages and
 *              any matching passages to the chat model. With no match it
 *              answers like a normal assistant.
 *   3. Stream: send the answer back as it's written, one JSON line per piece,
 *              then a line with the sources it cited. The answer is saved when
 *              it ends, even if it was stopped or failed.
 */
export async function POST(request: Request) {
  const user = await requireUser()
  if (user instanceof Response) return user

  if (!hasApiKey()) {
    return Response.json({ error: MISSING_KEY_MESSAGE }, { status: 500 })
  }

  const parsed = ChatRequest.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "That request wasn't valid." }, { status: 400 })
  }
  const { chatId, question, attachmentIds, model } = parsed.data
  // Paid models cost money per question, so only the admin may use them.
  if (user.tier !== "admin" && !isFreeModelId(model)) {
    return Response.json({ error: "Pick one of the listed models." }, { status: 400 })
  }

  let chat: ChatContext | null
  try {
    chat = await readChat(chatId, user.id)
  } catch (error) {
    return databaseError(error)
  }
  if (!chat) return Response.json({ error: "That chat isn't yours." }, { status: 404 })

  // Limits: one question from the person's allowance, one request for the answer.
  let refundQuestion: () => Promise<void>
  try {
    refundQuestion = await chargeQuestion(user)
    await chargeRequests(user).catch(async (error) => {
      await refundQuestion()
      throw error
    })
  } catch (error) {
    if (error instanceof LimitError) return Response.json({ error: error.message }, { status: error.status })
    throw error
  }

  // 1. Search
  let passages: Passage[]
  try {
    passages = await findRelevantPassages({
      question,
      chatFileIds: [...chat.fileIds, ...attachmentIds],
      user,
      beforeEmbedding: () => chargeRequests(user),
    })
  } catch (error) {
    await refundQuestion()
    if (error instanceof LimitError) return Response.json({ error: error.message }, { status: error.status })
    console.error("Search failed:", error)
    const message = describeOpenRouterError(error) ?? "Couldn't search your documents. Try again."
    return Response.json({ error: message }, { status: 502 })
  }

  // Stopped (or the chat deleted) while searching: nothing to answer or save.
  if (request.signal.aborted) {
    await refundQuestion()
    return new Response(null, { status: 499 })
  }

  // 2. Answer
  let askedAt: Date
  try {
    askedAt = await saveQuestion({ chatId, userId: user.id, question, attachmentIds, newChat: !chat.saved })
  } catch (error) {
    await refundQuestion()
    return databaseError(error)
  }

  const sources = numberSources(passages)
  const messages: ModelMessage[] = [...chat.history, { role: "user", content: question }]
  const result = streamText({
    model: openRouter.chat(model),
    instructions: buildInstructions(sources, model),
    messages,
    temperature: TEMPERATURE,
    abortSignal: request.signal,
  })

  // 3. Stream
  const encoder = new TextEncoder()
  /** False once the browser stops reading (Stop, or the tab closed). */
  let open = true
  const stopped = () => !open || request.signal.aborted

  async function streamAndSave(controller: ReadableStreamDefaultController<Uint8Array>) {
    const send = (event: StreamEvent) => {
      if (open) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
    }

    let answer = ""
    let status: AnswerStatus = "done"
    let error: string | undefined
    try {
      for await (const part of result.fullStream) {
        if (stopped()) break
        if (part.type === "text-delta") {
          answer += part.text
          send({ type: "token", text: part.text })
        } else if (part.type === "error") {
          throw part.error
        }
      }
      if (stopped()) status = "stopped"
    } catch (cause) {
      // The AI SDK already logs the error on the server.
      if (stopped()) {
        status = "stopped"
      } else {
        status = "error"
        error = describeOpenRouterError(cause, { chatModel: true }) ?? "The answer stopped because of an error. Try again."
        // A failed answer shouldn't use up one of the person's questions.
        if (!answer) await refundQuestion().catch(() => {})
      }
    }

    const cited = citedSources(answer, sources)
    if (status === "done" && cited.length > 0) send({ type: "sources", sources: cited })
    if (status === "error" && error) send({ type: "error", message: error })

    // Saved before the stream closes, so a reload right after the answer shows it.
    await saveAnswer({ chatId, askedAt, content: answer, sources: cited, status, error }).catch((cause) =>
      console.error("Couldn't save the answer:", cause)
    )
    if (open) controller.close()
  }

  let finished = Promise.resolve()
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      finished = streamAndSave(controller)
      return finished
    },
    cancel() {
      open = false
    },
  })
  // Keeps the server working until the answer is saved, even after the browser stops reading.
  after(() => finished)

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  })
}

function databaseError(error: unknown) {
  console.error("Chat storage failed:", error)
  const noTables = String(error).includes("no such table")
  return Response.json(
    {
      error: noTables
        ? "The database isn't set up yet. Run `pnpm db:push`, then try again."
        : "Couldn't save this chat. Try again.",
    },
    { status: 500 }
  )
}
