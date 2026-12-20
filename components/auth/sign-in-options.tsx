"use client"

import { useActionState } from "react"
import { useFormStatus } from "react-dom"

import { GoogleIcon } from "@/components/auth/google-icon"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { signInWithGoogle, startDemo } from "@/lib/auth/actions"
import { cn } from "@/lib/utils"

function GoogleSubmit({ className }: { className?: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="outline" size="lg" disabled={pending} className={cn("h-10 border-line-strong", className)}>
      {pending ? <Spinner data-icon="inline-start" /> : <GoogleIcon className="size-4" data-icon="inline-start" />}
      Continue with Google
    </Button>
  )
}

/** "Continue with Google". Shown only when the server has Google sign-in set up. */
export function GoogleButton({ className }: { className?: string }) {
  return (
    <form action={signInWithGoogle} className="contents">
      <GoogleSubmit className={className} />
    </form>
  )
}

/** "Try the demo": signs in to a new temporary guest account, or says why it can't. */
export function DemoButton({ className, variant = "pop" }: { className?: string; variant?: "pop" | "outline" }) {
  const [state, action, pending] = useActionState(startDemo, {})
  return (
    <form action={action} className={cn("flex flex-col gap-2", className)}>
      <Button type="submit" variant={variant} size="lg" disabled={pending} className="h-10 px-4">
        {pending && <Spinner data-icon="inline-start" />}
        {pending ? "Starting the demo…" : "Try the demo"}
      </Button>
      {state.error && (
        <p role="alert" className="text-xs text-destructive">
          {state.error}
        </p>
      )}
    </form>
  )
}
