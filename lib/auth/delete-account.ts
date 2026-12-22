import "server-only"

import { eq, inArray, like, or } from "drizzle-orm"

import { db } from "@/lib/db"
import { accounts, chats, chunks, counters, documents, emailCodes, messages, users } from "@/lib/db/schema"

/**
 * Deletes a user and everything that belongs to them, in one transaction:
 * either all of it goes, or (if anything fails) nothing does.
 *
 * The tables' foreign keys would cascade from the user row on their own, but
 * each table is cleared here by name, children before parents, so the promise
 * "everything is deleted" doesn't depend on a database setting.
 */
export async function deleteUserAndData(userId: string, email: string) {
  await db.transaction(async (tx) => {
    const theirDocuments = tx.select({ id: documents.id }).from(documents).where(eq(documents.userId, userId))
    const theirChats = tx.select({ id: chats.id }).from(chats).where(eq(chats.userId, userId))

    // Their files: the passages and embeddings read from them, then the files' text and details.
    await tx.delete(chunks).where(inArray(chunks.documentId, theirDocuments))
    await tx.delete(documents).where(eq(documents.userId, userId))

    // Their conversations: every question and answer, then the chats.
    await tx.delete(messages).where(inArray(messages.chatId, theirChats))
    await tx.delete(chats).where(eq(chats.userId, userId))

    // Their usage counters ("questions:<id>:<day>", "uploads:<id>:<day>") and any unused emailed code.
    await tx
      .delete(counters)
      .where(or(like(counters.key, `questions:${userId}%`), like(counters.key, `uploads:${userId}%`)))
    await tx.delete(emailCodes).where(eq(emailCodes.email, email))

    // Their sign-in methods (e.g. the linked Google account), then the account itself.
    await tx.delete(accounts).where(eq(accounts.userId, userId))
    await tx.delete(users).where(eq(users.id, userId))
  })
}
