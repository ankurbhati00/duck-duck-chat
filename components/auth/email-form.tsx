"use client"

import { useActionState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { signInWithEmail, signUpWithEmail } from "@/lib/auth/actions"

const fieldClass = "h-10 bg-card px-3 text-[15px] md:text-[15px] dark:bg-card"

/** The email-and-password form, for signing up or signing in. Errors show above the button. */
export function EmailForm({ mode }: { mode: "signup" | "login" }) {
  const signup = mode === "signup"
  const [state, action, pending] = useActionState(signup ? signUpWithEmail : signInWithEmail, {})

  return (
    <form action={action} className="flex flex-col gap-4">
      {signup && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            maxLength={60}
            defaultValue={state.values?.name}
            className={fieldClass}
          />
        </div>
      )}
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
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={signup ? "new-password" : "current-password"}
          required
          minLength={signup ? 8 : undefined}
          maxLength={72}
          aria-describedby={signup ? "password-hint" : undefined}
          className={fieldClass}
        />
        {signup && (
          <p id="password-hint" className="text-xs text-muted-foreground">
            At least 8 characters.
          </p>
        )}
      </div>

      {state.error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}

      <Button type="submit" variant="pop" size="lg" disabled={pending} className="mt-1 h-10">
        {pending && <Spinner data-icon="inline-start" />}
        {signup ? "Create account" : "Sign in"}
      </Button>
    </form>
  )
}
