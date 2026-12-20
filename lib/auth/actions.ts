"use server"

import bcrypt from "bcryptjs"
import { eq } from "drizzle-orm"
import { AuthError, CredentialsSignin } from "next-auth"
import { z } from "zod"

import { signIn, signOut } from "@/auth"
import { isAdminEmail } from "@/lib/auth/admin"
import { clientIp } from "@/lib/auth/ip"
import { messageFor } from "@/lib/auth/messages"
import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { allowSignup, LimitError } from "@/lib/limits"

/** What a form shows after a failed attempt: a message, and the values to put back in the fields. */
export type FormState = { error?: string; values?: { name?: string; email?: string } }

/** Turns a failed NextAuth sign-in into a message. Anything else (including the success redirect) is rethrown. */
function failure(error: unknown, values?: FormState["values"]): FormState {
  if (error instanceof CredentialsSignin) return { error: messageFor(error.code), values }
  if (error instanceof AuthError) return { error: messageFor(error.type), values }
  throw error
}

const SignUp = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(60, "Use a shorter name."),
  email: z
    .email("Enter a valid email address.")
    .trim()
    .transform((email) => email.toLowerCase()),
  // bcrypt only reads the first 72 bytes of a password.
  password: z.string().min(8, "Use at least 8 characters for your password.").max(72, "Use at most 72 characters."),
})

/** The sign-up form: creates an email-and-password account, then signs in. */
export async function signUpWithEmail(_previous: FormState, form: FormData): Promise<FormState> {
  const values = { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? "") }
  const parsed = SignUp.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, values }
  const { name, email, password } = parsed.data

  // The admin's account is made by `pnpm db:seed`; signing up can't claim it.
  if (isAdminEmail(email)) return { error: messageFor("email_taken"), values }

  const [existing] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.email, email))
  if (existing) {
    return { error: messageFor(existing.passwordHash ? "email_taken" : "use_google"), values }
  }

  try {
    await allowSignup(await clientIp())
  } catch (error) {
    if (error instanceof LimitError) return { error: error.message, values }
    throw error
  }

  const passwordHash = await bcrypt.hash(password, 10)
  await db.insert(users).values({ name, email, passwordHash })

  try {
    await signIn("password", { email, password, redirectTo: "/" })
  } catch (error) {
    return failure(error, values)
  }
  return {}
}

/** The sign-in form: email and password. */
export async function signInWithEmail(_previous: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "")
  try {
    await signIn("password", { email, password: String(form.get("password") ?? ""), redirectTo: "/" })
  } catch (error) {
    return failure(error, { email })
  }
  return {}
}

/** "Continue with Google": sends the browser to Google and back. */
export async function signInWithGoogle() {
  await signIn("google", { redirectTo: "/" })
}

/** "Try the demo": a new temporary guest account with the sample files. */
export async function startDemo(): Promise<FormState> {
  try {
    await signIn("demo", { redirectTo: "/" })
  } catch (error) {
    return failure(error)
  }
  return {}
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" })
}
