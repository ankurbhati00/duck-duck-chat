import "server-only"

import { and, asc, desc, eq, inArray } from "drizzle-orm"

import { db } from "@/lib/db"
import { chats, documents, messages } from "@/lib/db/schema"
import type { AnswerStatus, AttachedFile, Chat, ChatMessage, Source } from "@/lib/types"
import { chatTitle } from "@/lib/utils"

/**
 * Saved chats. POST /api/chat saves each question as it arrives and its answer
 * when the answer ends, so a chat survives reloads and shows on any device.
 */

/** How many earlier messages go with a question, so follow-ups make sense. */
const HISTORY_LENGTH = 6

export type ChatContext = {
  /** False until the chat's first question is saved. */
  saved: boolean
  /** The last few messages that have text, oldest first, for the model. */
  history: { role: "user" | "assistant"; content: string }[]
  /** Files attached anywhere in the chat so far. */
  fileIds: string[]
}

/** What answering in a chat needs from its earlier messages. Null if the chat is someone else's. */
export async function readChat(chatId: string, userId: string): Promise<ChatContext | null> {
  const [chat] = await db.select({ userId: chats.userId }).from(chats).where(eq(chats.id, chatId))
  if (!chat) return { saved: false, history: [], fileIds: [] }
  if (chat.userId !== userId) return null

  const rows = await db
    .select({ role: messages.role, content: messages.content, status: messages.status, attachments: messages.attachments })
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.createdAt))

  return {
    saved: true,
    history: rows
      .filter((m) => m.content && m.status !== "error")
      .slice(-HISTORY_LENGTH)
      .map(({ role, content }) => ({ role, content })),
    fileIds: rows.flatMap((m) => m.attachments ?? []).map((file) => file.id),
  }
}

/**
 * Saves a question, and starts its chat if it's the first one. Returns when
 * it was asked, so its answer can be saved right after it.
 */
export async function saveQuestion({
  chatId,
  userId,
  question,
  attachmentIds,
  newChat,
}: {
  chatId: string
  userId: string
  question: string
  attachmentIds: string[]
  newChat: boolean
}): Promise<Date> {
  // Name, size and type of each attached file, from the person's own files only.
  const found: AttachedFile[] = attachmentIds.length
    ? await db
        .select({ id: documents.id, name: documents.name, size: documents.size, kind: documents.kind })
        .from(documents)
        .where(and(eq(documents.userId, userId), inArray(documents.id, attachmentIds)))
    : []
  const attachments = attachmentIds.flatMap((id) => found.filter((file) => file.id === id))

  const askedAt = new Date()
  await db.transaction(async (tx) => {
    if (newChat) {
      await tx.insert(chats).values({ id: chatId, userId, title: chatTitle(question), createdAt: askedAt }).onConflictDoNothing()
    }
    await tx.insert(messages).values({
      chatId,
      role: "user",
      content: question,
      attachments: attachments.length ? attachments : null,
      createdAt: askedAt,
    })
  })
  return askedAt
}

/**
 * Saves an answer, finished or not, right after its question. Fails if the
 * chat was deleted while the answer was being written.
 */
export async function saveAnswer({
  chatId,
  askedAt,
  content,
  sources,
  status,
  error,
}: {
  chatId: string
  askedAt: Date
  content: string
  sources: Source[]
  status: AnswerStatus
  error?: string
}) {
  await db.insert(messages).values({
    chatId,
    role: "assistant",
    content,
    sources: sources.length ? sources : null,
    status,
    error: error ?? null,
    // One millisecond after the question, so it always sorts right after it.
    createdAt: new Date(askedAt.getTime() + 1),
  })
}

/** Every chat the person has saved, newest first, with its messages in order. */
export async function listChats(userId: string): Promise<Chat[]> {
  const chatRows = await db
    .select({ id: chats.id, title: chats.title, createdAt: chats.createdAt })
    .from(chats)
    .where(eq(chats.userId, userId))
    .orderBy(desc(chats.createdAt))
  const messageRows = await db
    .select({
      id: messages.id,
      chatId: messages.chatId,
      role: messages.role,
      content: messages.content,
      attachments: messages.attachments,
      sources: messages.sources,
      status: messages.status,
      error: messages.error,
    })
    .from(messages)
    .innerJoin(chats, eq(messages.chatId, chats.id))
    .where(eq(chats.userId, userId))
    .orderBy(asc(messages.createdAt))

  const byId = new Map(
    chatRows.map((chat) => [chat.id, { ...chat, createdAt: chat.createdAt.getTime(), messages: [] as ChatMessage[] }])
  )
  for (const { chatId, ...m } of messageRows) {
    byId.get(chatId)?.messages.push({
      id: m.id,
      role: m.role,
      content: m.content,
      // The browser no longer has these files: they open from the stored text.
      attachments: m.attachments?.map((file) => ({ ...file, status: "ready" as const })),
      sources: m.sources ?? undefined,
      status: m.status ?? undefined,
      error: m.error ?? undefined,
    })
  }
  return [...byId.values()]
}

/** Deletes one of the person's chats, and its messages with it. */
export async function deleteChat(chatId: string, userId: string) {
  await db.delete(chats).where(and(eq(chats.id, chatId), eq(chats.userId, userId)))
}
