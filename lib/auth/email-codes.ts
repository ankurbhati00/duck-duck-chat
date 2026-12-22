import "server-only"

import { randomInt } from "node:crypto"

import bcrypt from "bcryptjs"
import { and, eq, lt, sql } from "drizzle-orm"

import { db } from "@/lib/db"
import { emailCodes } from "@/lib/db/schema"
import { sendCodeEmail } from "@/lib/email"
import { allowCodeEmail, LimitError } from "@/lib/limits"

/**
 * Proves someone owns an inbox, with a 6-digit code sent to it. Used for:
 *
 *   signup  creating an account with email and password
 *   reset   choosing a new password after forgetting the old one
 *
 * The steps are the same for both:
 *   1. sendCode   emails a random code and stores only its hash
 *   2. checkCode  they type the code in: it must match, within CODE_MINUTES
 *                 and MAX_TRIES, and be for the same purpose
 *   3. the change is made (lib/auth/actions.ts), then clearCode
 *
 * The code proves only that they can read the inbox. The rest (name, new
 * password) is sent again together with the code, so a half-finished sign-up
 * or reset can't be taken over: whoever enters the right code sets the password.
 */

export type CodePurpose = "signup" | "reset"

const CODE_MINUTES = 10
const MAX_TRIES = 5
const RESEND_AFTER_SECONDS = 60

/** The code is wrong, expired or used up. The message is shown to the person as is. */
export class CodeError extends Error {}

function forEmail(purpose: CodePurpose, email: string) {
  return and(eq(emailCodes.purpose, purpose), eq(emailCodes.email, email))
}

/** Emails a new code to this address, replacing any earlier one for the same purpose. */
export async function sendCode(purpose: CodePurpose, email: string, ip: string) {
  const now = new Date()
  const [previous] = await db.select({ sentAt: emailCodes.sentAt }).from(emailCodes).where(forEmail(purpose, email))
  if (previous && now.getTime() - previous.sentAt.getTime() < RESEND_AFTER_SECONDS * 1000) {
    throw new LimitError("A code was just sent. Wait a minute before asking for another one.")
  }
  await allowCodeEmail(ip, email)

  // Codes that expired unused are no longer needed.
  await db.delete(emailCodes).where(lt(emailCodes.expiresAt, now))

  // randomInt is cryptographically random, unlike Math.random, so codes can't be predicted.
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0")
  const row = {
    codeHash: await bcrypt.hash(code, 10),
    attempts: 0,
    sentAt: now,
    expiresAt: new Date(now.getTime() + CODE_MINUTES * 60_000),
  }
  await db
    .insert(emailCodes)
    .values({ email, purpose, ...row })
    .onConflictDoUpdate({ target: [emailCodes.email, emailCodes.purpose], set: row })

  try {
    await sendCodeEmail(purpose, email, code, CODE_MINUTES)
  } catch (error) {
    // Nobody got this code: remove it, so they can ask again without waiting a minute.
    await db.delete(emailCodes).where(forEmail(purpose, email))
    throw error
  }
}

/** Throws a CodeError unless `code` is the one last emailed to this address for this purpose, still valid. */
export async function checkCode(purpose: CodePurpose, email: string, code: string) {
  // Count the try before comparing, in one statement, so guesses sent all at once can't get past MAX_TRIES.
  const [row] = await db
    .update(emailCodes)
    .set({ attempts: sql`${emailCodes.attempts} + 1` })
    .where(and(forEmail(purpose, email), lt(emailCodes.attempts, MAX_TRIES)))
    .returning()

  if (!row) throw new CodeError("This code no longer works. Send a new one.")
  if (row.expiresAt < new Date()) throw new CodeError("This code has expired. Send a new one.")
  if (!(await bcrypt.compare(code, row.codeHash))) {
    throw new CodeError(
      row.attempts >= MAX_TRIES
        ? "That code isn't right, and that was the last try. Send a new code."
        : "That code isn't right. Check the email and try again."
    )
  }
}

/** Removes the code once it has been used, so it can't be used again. */
export async function clearCode(purpose: CodePurpose, email: string) {
  await db.delete(emailCodes).where(forEmail(purpose, email))
}
