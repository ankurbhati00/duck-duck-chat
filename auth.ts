import { DrizzleAdapter } from "@auth/drizzle-adapter"
import bcrypt from "bcryptjs"
import { eq } from "drizzle-orm"
import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import Google from "next-auth/providers/google"
import { z } from "zod"

import { clientIp } from "@/lib/auth/ip"
import { db } from "@/lib/db"
import { accounts, users } from "@/lib/db/schema"
import { createGuest } from "@/lib/demo"
import { allowSignup, LimitError } from "@/lib/limits"

declare module "next-auth" {
  interface Session {
    user: { id: string } & DefaultSession["user"]
  }
}

/**
 * A sign-in that failed for a reason the person should hear about. The code
 * reaches the sign-in page, which turns it into a message (lib/auth/messages.ts).
 */
class SignInFailed extends CredentialsSignin {
  constructor(code: string) {
    super()
    this.code = code
  }
}

const PasswordSignIn = z.object({
  email: z.email().transform((email) => email.trim().toLowerCase()),
  password: z.string().min(1),
})

/** A real bcrypt hash of a throwaway password, compared against when the email isn't registered. */
const DUMMY_HASH = "$2b$10$vV/Xkm6o/ppicZM5yafpteiKvZ7L5Q7emi/INSzW6uQIbWqP0FmhK"

/** Whether "Continue with Google" is set up: AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET in .env.local. */
export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)

/**
 * Sign-in for the whole app, with NextAuth (Auth.js v5). Three ways in:
 *
 *   google    "Continue with Google". Someone who signed up with the same
 *             Gmail address and a password gets the Google login linked to
 *             that account: Google has verified the address.
 *   password  email and password, for accounts made on the sign-up page.
 *   demo      one click: a temporary guest account with a sample document.
 *
 * Sessions are JWT cookies (the only kind the email/password provider supports).
 * The cookie holds just the user id; lib/auth/current-user.ts looks the rest up.
 */
export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  adapter: DrizzleAdapter(db, { usersTable: users, accountsTable: accounts }),
  session: { strategy: "jwt" },
  // Use the Host header for redirect URLs. Safe on Vercel and Railway, which set it themselves.
  trustHost: true,
  pages: { signIn: "/login", error: "/login" },
  providers: [
    ...(googleEnabled ? [Google({ allowDangerousEmailAccountLinking: true })] : []),

    Credentials({
      id: "password",
      name: "Email and password",
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const parsed = PasswordSignIn.safeParse(credentials)
        if (!parsed.success) throw new SignInFailed("wrong_password")
        const { email, password } = parsed.data

        const [user] = await db.select().from(users).where(eq(users.email, email))
        // Compare even when there's no such user or it has no password (made with
        // Google), so every case takes the same time and gets the same message:
        // nobody learns from this form which emails have accounts.
        const hash = user?.passwordHash ?? DUMMY_HASH
        const matches = await bcrypt.compare(password, hash)
        // Checking passwordHash too: an account without a password must never match DUMMY_HASH.
        if (!user?.passwordHash || !matches) throw new SignInFailed("wrong_password")

        return { id: user.id, name: user.name, email: user.email, image: user.image }
      },
    }),

    Credentials({
      id: "demo",
      name: "Demo",
      credentials: {},
      async authorize() {
        try {
          return await createGuest()
        } catch (error) {
          if (error instanceof LimitError) throw new SignInFailed("demo_limit")
          throw error
        }
      },
    }),
  ],
  callbacks: {
    /** Limits how many accounts one network can create a day, Google sign-ups included. */
    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user.email) return true
      const [existing] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, user.email.toLowerCase()))
      if (existing) return true
      try {
        await allowSignup(await clientIp())
        return true
      } catch (error) {
        if (error instanceof LimitError) return "/login?error=SignupLimit"
        throw error
      }
    },
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id
      return token
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub
      return session
    },
  },
  logger: {
    // A wrong password is expected, not an error worth a stack trace in the logs.
    error(error) {
      if (error instanceof CredentialsSignin) return
      console.error(error)
    },
  },
})
