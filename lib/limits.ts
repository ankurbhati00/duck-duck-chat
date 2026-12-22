import "server-only"

import { eq, sql } from "drizzle-orm"

import { db } from "@/lib/db"
import { counters } from "@/lib/db/schema"
import { SAMPLES } from "@/lib/demo/samples"
import { MAX_FILE_BYTES } from "@/lib/files"
import type { Tier, UsageSummary } from "@/lib/types"

/**
 * Every limit in the app, so nobody can run up the OpenRouter bill.
 *
 *   guest  one-click demo account: a few questions and uploads in total, deleted after a day
 *   user   signed-up account: questions and uploads per day
 *   admin  you (the email in ADMIN_EMAIL): no limits, paid models allowed
 *
 * On top of that, all guests together and all users together each get a share
 * of OpenRouter's daily free requests, so there's always some left for the admin.
 * Each number can be changed with the environment variable named next to it.
 */

/** Reads a whole-number setting, falling back when it's missing or not a number. */
function setting(name: string, fallback: number) {
  const value = Number(process.env[name])
  return process.env[name]?.trim() && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback
}

const MB = 1024 * 1024

type Allowance = {
  questions: number
  uploads: number
  /** Whether questions and uploads reset every day or are counted once. */
  period: "day" | "total"
  /** Most files kept at once. */
  storedFiles: number
  maxFileBytes: number
  maxPages: number
}

const ALLOWANCES: Record<Exclude<Tier, "admin">, Allowance> = {
  guest: {
    questions: setting("GUEST_QUESTIONS", 20),
    uploads: setting("GUEST_UPLOADS", 3),
    period: "total",
    // Their uploads, plus the sample files every guest starts with.
    storedFiles: setting("GUEST_UPLOADS", 3) + SAMPLES.length,
    maxFileBytes: setting("GUEST_MAX_FILE_MB", 5) * MB,
    maxPages: setting("GUEST_MAX_PAGES", 30),
  },
  user: {
    questions: setting("USER_QUESTIONS_PER_DAY", 50),
    uploads: setting("USER_UPLOADS_PER_DAY", 10),
    period: "day",
    storedFiles: setting("USER_MAX_FILES", 25),
    maxFileBytes: setting("USER_MAX_FILE_MB", 10) * MB,
    maxPages: setting("USER_MAX_PAGES", 100),
  },
}

/** OpenRouter requests a day shared by all guests, and by all signed-up users. */
const DAILY_POOL: Record<Exclude<Tier, "admin">, number> = {
  guest: setting("GUEST_REQUESTS_PER_DAY", 300),
  user: setting("USER_REQUESTS_PER_DAY", 500),
}

/** Free requests OpenRouter allows the whole account a day: 50, or 1,000 once it has bought 10 credits. */
const OPENROUTER_DAILY_LIMIT = setting("FREE_REQUESTS_PER_DAY", 50)

const DEMO_SESSIONS_PER_IP = setting("DEMO_SESSIONS_PER_IP", 5)
const SIGNUPS_PER_IP = setting("SIGNUPS_PER_IP", 3)

/**
 * `pnpm dev` skips the anti-abuse caps below (demos and sign-ups per network,
 * emailed codes): running locally, every visitor shares one address ("local"),
 * so a few test sign-ups would use them up. NODE_ENV is "development" only
 * under `next dev`, so a deployed app always keeps them. The allowances and
 * daily request pools still apply: they guard the real OpenRouter key, which
 * development and production share.
 */
const abuseCapsOff = process.env.NODE_ENV === "development"

/**
 * Sign-up codes are sent from the admin's own Gmail, which allows about 500
 * emails a day. These caps keep the app from being used to flood inboxes and
 * get that account blocked: per network, per inbox, and for everyone together.
 */
const CODE_EMAILS_PER_IP = setting("CODE_EMAILS_PER_IP", 5)
const CODE_EMAILS_PER_ADDRESS = setting("CODE_EMAILS_PER_ADDRESS", 5)
const CODE_EMAILS_PER_DAY = setting("CODE_EMAILS_PER_DAY", 100)

/** Hours a demo guest and their files are kept. */
export const GUEST_LIFETIME_HOURS = setting("GUEST_LIFETIME_HOURS", 24)

/** A limit was reached. The message is shown to the person as is. */
export class LimitError extends Error {
  readonly status = 429
}

type Who = { id: string; tier: Tier }

/** Today in UTC, e.g. "2026-12-20". OpenRouter's daily limit resets at midnight UTC too. */
function today() {
  return new Date().toISOString().slice(0, 10)
}

const keys = {
  questions: (who: Who) =>
    who.tier === "guest" ? `questions:${who.id}` : `questions:${who.id}:${today()}`,
  uploads: (who: Who) => (who.tier === "guest" ? `uploads:${who.id}` : `uploads:${who.id}:${today()}`),
  pool: (tier: Exclude<Tier, "admin">) => `requests:${tier}:${today()}`,
  openRouter: () => `requests:all:${today()}`,
  demoIp: (ip: string) => `demo-sessions:${ip}:${today()}`,
  signupIp: (ip: string) => `signups:${ip}:${today()}`,
  codeEmailsIp: (ip: string) => `code-emails:ip:${ip}:${today()}`,
  codeEmailsAddress: (email: string) => `code-emails:to:${email}:${today()}`,
  codeEmails: () => `code-emails:all:${today()}`,
}

// --- Counters ---------------------------------------------------------------

/**
 * Adds `amount` to a counter unless that would take it past `limit`.
 * Returns whether it was added. One statement, so two requests at once can't both squeeze in.
 */
async function consume(key: string, limit: number, amount = 1) {
  if (amount > limit) return false
  const rows = await db
    .insert(counters)
    .values({ key, count: amount })
    .onConflictDoUpdate({
      target: counters.key,
      set: { count: sql`${counters.count} + ${amount}` },
      setWhere: sql`${counters.count} + ${amount} <= ${limit}`,
    })
    .returning({ count: counters.count })
  return rows.length > 0
}

/** Adds to a counter that has no limit. */
async function add(key: string, amount = 1) {
  await db
    .insert(counters)
    .values({ key, count: amount })
    .onConflictDoUpdate({ target: counters.key, set: { count: sql`${counters.count} + ${amount}` } })
}

/** Gives back what `consume` took, e.g. when the request failed. */
async function refund(key: string, amount = 1) {
  await db
    .update(counters)
    .set({ count: sql`max(0, ${counters.count} - ${amount})` })
    .where(eq(counters.key, key))
}

async function read(key: string) {
  const [row] = await db.select({ count: counters.count }).from(counters).where(eq(counters.key, key))
  return row?.count ?? 0
}

// --- What the routes call ---------------------------------------------------

/**
 * Call before each request to OpenRouter (embedding or answering), with how many requests it makes.
 * Guests and users draw from their daily shared pool; admins only get counted.
 */
export async function chargeRequests(who: Who, amount = 1) {
  if (who.tier !== "admin") {
    const ok = await consume(keys.pool(who.tier), DAILY_POOL[who.tier], amount)
    if (!ok) {
      throw new LimitError(
        who.tier === "guest"
          ? "The demo is busy today. Create a free account to keep going."
          : "The app has reached today's limit for everyone. Try again tomorrow."
      )
    }
  }
  await add(keys.openRouter(), amount)
}

/**
 * Call when a question arrives, before any work. Takes one question from the
 * person's allowance and returns a function that gives it back if the answer fails.
 */
export async function chargeQuestion(who: Who): Promise<() => Promise<void>> {
  if (who.tier === "admin") return async () => {}
  const allowance = ALLOWANCES[who.tier]
  const key = keys.questions(who)
  if (!(await consume(key, allowance.questions))) {
    throw new LimitError(
      who.tier === "guest"
        ? `You've used all ${allowance.questions} demo questions. Create a free account to keep going.`
        : `You've used today's ${allowance.questions} questions. They reset at midnight UTC.`
    )
  }
  return () => refund(key)
}

/**
 * Call when a file arrives, before reading it: checks its size and the
 * person's upload allowance, and takes one upload. Returns a function that
 * gives it back if the upload fails.
 */
export async function chargeUpload(who: Who, file: { size: number }, storedFiles: number) {
  if (who.tier === "admin") return async () => {}
  const allowance = ALLOWANCES[who.tier]

  if (file.size > allowance.maxFileBytes) {
    throw new LimitError(`Files can be up to ${allowance.maxFileBytes / MB} MB${who.tier === "guest" ? " in the demo" : ""}.`)
  }
  if (storedFiles >= allowance.storedFiles) {
    throw new LimitError(`You can keep up to ${allowance.storedFiles} files. Remove one to add another.`)
  }
  const key = keys.uploads(who)
  if (!(await consume(key, allowance.uploads))) {
    throw new LimitError(
      who.tier === "guest"
        ? `You've used all ${allowance.uploads} demo uploads. Create a free account to add more files.`
        : `You've added today's ${allowance.uploads} files. More tomorrow.`
    )
  }
  return () => refund(key)
}

/** Call once the file's text is read: long documents cost many embedding requests. */
export function checkPages(who: Who, pages: number) {
  if (who.tier === "admin") return
  const { maxPages } = ALLOWANCES[who.tier]
  if (pages > maxPages) {
    throw new LimitError(`Files can be up to ${maxPages} pages${who.tier === "guest" ? " in the demo" : ""}. This one has ${pages}.`)
  }
}

/** The biggest file this person may upload, for the message the browser shows before sending. */
export function maxFileBytes(tier: Tier) {
  return tier === "admin" ? MAX_FILE_BYTES : ALLOWANCES[tier].maxFileBytes
}

/** Whether this IP address may start another demo session today, and whether the demo has room left. */
export async function allowDemoSession(ip: string) {
  const pool = await read(keys.pool("guest"))
  if (pool >= DAILY_POOL.guest) {
    throw new LimitError("The demo is busy today. Create a free account instead, it takes a few seconds.")
  }
  if (abuseCapsOff) return
  if (!(await consume(keys.demoIp(ip), DEMO_SESSIONS_PER_IP))) {
    throw new LimitError("You've started the demo several times today. Create a free account to keep going.")
  }
}

/** Whether this IP address may create another account today. */
export async function allowSignup(ip: string) {
  if (abuseCapsOff) return
  if (!(await consume(keys.signupIp(ip), SIGNUPS_PER_IP))) {
    throw new LimitError("Too many accounts were created from this network today. Try again tomorrow.")
  }
}

/** Whether another sign-up code may be emailed: to this address, from this network, and today at all. */
export async function allowCodeEmail(ip: string, email: string) {
  if (abuseCapsOff) return
  if (!(await consume(keys.codeEmailsIp(ip), CODE_EMAILS_PER_IP))) {
    throw new LimitError("Too many codes were sent from this network today. Try again tomorrow.")
  }
  if (!(await consume(keys.codeEmailsAddress(email), CODE_EMAILS_PER_ADDRESS))) {
    throw new LimitError("Too many codes were sent to this email today. Try again tomorrow.")
  }
  if (!(await consume(keys.codeEmails(), CODE_EMAILS_PER_DAY))) {
    throw new LimitError("Email sign-up is busy today. Try again tomorrow, or continue with Google.")
  }
}

/** What's left for this person, for the counter next to the message box. */
export async function usageFor(who: Who): Promise<UsageSummary> {
  if (who.tier === "admin") {
    const used = await read(keys.openRouter())
    return { tier: "admin", period: "day", questions: null, uploads: null, requests: { used, limit: OPENROUTER_DAILY_LIMIT } }
  }
  const allowance = ALLOWANCES[who.tier]
  const [questions, uploads] = await Promise.all([read(keys.questions(who)), read(keys.uploads(who))])
  return {
    tier: who.tier,
    period: allowance.period,
    questions: { used: questions, limit: allowance.questions },
    uploads: { used: uploads, limit: allowance.uploads },
    requests: null,
  }
}
