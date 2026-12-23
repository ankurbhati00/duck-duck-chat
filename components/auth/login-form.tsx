"use client"

import { useActionState } from "react"
import Link from "next/link"

import { PasswordInput } from "@/components/auth/password-input"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { signInWithEmail } from "@/lib/auth/actions"

/** The look of the text fields on the sign-in and sign-up pages. */
export const fieldClass = "h-10 bg-card px-3 text-[15px] md:text-[15px] dark:bg-card"

/** A form's error, shown above its button. */
export function FormError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  )
}

/** Sign-in with email and password. Errors show above the button. */
export function LoginForm() {
  const [state, action, pending] = useActionState(signInWithEmail, {})

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          className={fieldClass}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="password">Password</Label>
          <Link
            href="/reset-password"
            className="rounded-sm text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          required
          maxLength={72}
          className={fieldClass}
        />
      </div>

      <FormError message={state.error} />

      <Button type="submit" variant="pop" size="lg" disabled={pending} className="mt-1 h-10">
        {pending && <Spinner data-icon="inline-start" />}
        Sign in
      </Button>
    </form>
  )
}
