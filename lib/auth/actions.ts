"use server"

import bcrypt from "bcryptjs"
import { eq, sql } from "drizzle-orm"
import { AuthError, CredentialsSignin } from "next-auth"
import { z } from "zod"

import { signIn, signOut } from "@/auth"
import { isAdminEmail } from "@/lib/auth/admin"
import { getCurrentUser } from "@/lib/auth/current-user"
import { deleteUserAndData } from "@/lib/auth/delete-account"
import { clientIp } from "@/lib/auth/ip"
import { messageFor } from "@/lib/auth/messages"
import { checkCode, clearCode, CodeError, sendCode } from "@/lib/auth/email-codes"
import { db } from "@/lib/db"
import { users } from "@/lib/db/schema"
import { allowSignup, LimitError } from "@/lib/limits"

/** What a form shows after a failed attempt: a message, and the values to put back in the fields. */
export type FormState = { error?: string; values?: { email?: string } }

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

const Email = z.object({
  email: z
    .email("Enter a valid email address.")
    .trim()
    .transform((email) => email.toLowerCase()),
})

const Code = z.string().regex(/^\d{6}$/, "Enter the 6-digit code from the email.")

const SignUpWithCode = SignUp.extend({ code: Code })

const NewPassword = Email.extend({
  code: Code,
  password: SignUp.shape.password,
  confirm: z.string(),
}).refine((values) => values.password === values.confirm, { message: "The two passwords don't match." })

/** What a form with an emailed code shows after each step: a message, or that the code was sent. */
export type CodeFormState = { error?: string; codeSent?: boolean }

/** Emails a code, and turns any problem into a message for the form. */
async function emailCode(purpose: "signup" | "reset", email: string): Promise<CodeFormState> {
  try {
    await sendCode(purpose, email, await clientIp())
  } catch (error) {
    if (error instanceof LimitError) return { error: error.message }
    console.error("Emailing a code failed:", error)
    return { error: "We couldn't send the email just now. Try again in a minute." }
  }
  return { codeSent: true }
}

/** Why this email can't sign up, or null when it can. */
async function signupBlocked(email: string) {
  // The admin's account is made by `pnpm db:seed`; signing up can't claim it.
  if (isAdminEmail(email)) return messageFor("email_taken")
  // Made with a password or with Google: either way, they should sign in instead.
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email))
  if (existing) return messageFor("email_taken")
  return null
}

/**
 * Sign-up, step 1 (and "Send a new code"): checks the details, then emails a
 * 6-digit code to prove the address is theirs. No account exists yet.
 */
export async function startSignup(_previous: CodeFormState, form: FormData): Promise<CodeFormState> {
  const parsed = SignUp.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  const { email } = parsed.data

  const blocked = await signupBlocked(email)
  if (blocked) return { error: blocked }
  return emailCode("signup", email)
}

/**
 * Sign-up, step 2: the same details plus the emailed code. Creates the
 * account, marked as verified, and signs in.
 */
export async function finishSignup(_previous: CodeFormState, form: FormData): Promise<CodeFormState> {
  const parsed = SignUpWithCode.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  const { name, email, password, code } = parsed.data

  // Checked again: the address may have been taken since the code was sent, e.g. with Google.
  const blocked = await signupBlocked(email)
  if (blocked) return { error: blocked }

  try {
    await checkCode("signup", email, code)
    await allowSignup(await clientIp())
  } catch (error) {
    if (error instanceof CodeError || error instanceof LimitError) return { error: error.message }
    throw error
  }

  const passwordHash = await bcrypt.hash(password, 10)
  await db.insert(users).values({ name, email, passwordHash, emailVerified: new Date() })
  await clearCode("signup", email)

  try {
    await signIn("password", { email, password, redirectTo: "/" })
  } catch (error) {
    return failure(error)
  }
  return {}
}

/** Why this email can't reset its password, or null when it can. */
async function resetBlocked(email: string) {
  // The admin's password comes from ADMIN_PASSWORD, set with `pnpm db:seed`.
  if (isAdminEmail(email)) return "This account's password can't be reset here."
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email))
  if (!existing) return "No account uses this email. Check it, or create an account."
  return null
}

/** Forgot password, step 1 (and "Send a new code"): emails a code to the account's address. */
export async function startPasswordReset(_previous: CodeFormState, form: FormData): Promise<CodeFormState> {
  const parsed = Email.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  const { email } = parsed.data

  const blocked = await resetBlocked(email)
  if (blocked) return { error: blocked }
  return emailCode("reset", email)
}

/**
 * Forgot password, step 2: the emailed code and the new password, typed twice.
 * Saves the new password and signs in with it. For an account made with Google
 * this adds a password; signing in with Google keeps working too.
 */
export async function finishPasswordReset(_previous: CodeFormState, form: FormData): Promise<CodeFormState> {
  const parsed = NewPassword.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  const { email, code, password } = parsed.data

  const blocked = await resetBlocked(email)
  if (blocked) return { error: blocked }

  try {
    await checkCode("reset", email, code)
  } catch (error) {
    if (error instanceof CodeError) return { error: error.message }
    throw error
  }

  const passwordHash = await bcrypt.hash(password, 10)
  // The code proved they own the inbox, so the address counts as verified from now on.
  await db
    .update(users)
    .set({ passwordHash, emailVerified: sql`coalesce(${users.emailVerified}, ${Date.now()})` })
    .where(eq(users.email, email))
  await clearCode("reset", email)

  try {
    await signIn("password", { email, password, redirectTo: "/" })
  } catch (error) {
    return failure(error)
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

/**
 * "Continue with Google": sends the browser to Google and back. Ends the demo
 * first if one is open: NextAuth links a Google login to whoever is signed in,
 * so it would join the temporary guest account, or fail if it already has an
 * account of its own (OAuthAccountNotLinked).
 */
export async function signInWithGoogle() {
  await signOut({ redirect: false })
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

/**
 * "Delete account", the last step. The person typed their email in the first
 * step; it's checked again here against the signed-in account, then the
 * account and everything in it is deleted and they're signed out.
 * Only regular accounts: demo guests are deleted on their own after a day,
 * and the admin account is managed with `pnpm db:seed`.
 */
export async function deleteAccount(_previous: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const user = await getCurrentUser()
  if (!user) return { error: "You're signed out. Sign in again to delete your account." }
  if (user.tier !== "user" || !user.email) return { error: "This account can't be deleted here." }

  const typed = String(form.get("email") ?? "").trim().toLowerCase()
  if (typed !== user.email.toLowerCase()) return { error: "That email doesn't match this account." }

  await deleteUserAndData(user.id, user.email)
  await signOut({ redirectTo: "/" })
  return {}
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" })
}
