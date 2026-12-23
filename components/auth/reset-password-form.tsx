"use client"

import { useActionState, useState } from "react"

import { CodeButtons, CodeInput, CodeSentNote, FormNotice } from "@/components/auth/code-step"
import { fieldClass, FormError } from "@/components/auth/login-form"
import { PasswordInput } from "@/components/auth/password-input"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { finishPasswordReset, startPasswordReset, type CodeFormState } from "@/lib/auth/actions"

/**
 * Forgot password, in two steps: the account's email, then the 6-digit code
 * emailed to it with the new password typed twice. Signs in when it's done.
 */
export function ResetPasswordForm() {
  const [email, setEmail] = useState("")
  const [codeSent, setCodeSent] = useState(false)

  if (codeSent) return <NewPasswordStep email={email} onBack={() => setCodeSent(false)} />
  return <EmailStep email={email} onChange={setEmail} onCodeSent={() => setCodeSent(true)} />
}

/** Step 1: which account. Submitting emails the code. */
function EmailStep({
  email,
  onChange,
  onCodeSent,
}: {
  email: string
  onChange: (email: string) => void
  onCodeSent: () => void
}) {
  const [state, action, pending] = useActionState(async (previous: CodeFormState, form: FormData) => {
    const result = await startPasswordReset(previous, form)
    if (result.codeSent) onCodeSent()
    return result
  }, {})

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
          autoFocus
          value={email}
          onChange={(event) => onChange(event.target.value)}
          className={fieldClass}
        />
      </div>

      <FormError message={state.error} />

      <Button type="submit" variant="pop" size="lg" disabled={pending} className="mt-1 h-10">
        {pending && <Spinner data-icon="inline-start" />}
        {pending ? "Sending the code…" : "Send code"}
      </Button>
    </form>
  )
}

type CodeState = CodeFormState & { notice?: string }

/** Step 2: the code, and the new password twice so a typo can't lock them out. */
function NewPasswordStep({ email, onBack }: { email: string; onBack: () => void }) {
  // Held in state so a wrong code doesn't clear what they typed (React resets plain fields after each submit).
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")

  // One form, two buttons: "Change password" uses the code, "Send a new code" emails another.
  const [state, action] = useActionState(async (previous: CodeState, form: FormData): Promise<CodeState> => {
    if (form.get("intent") === "resend") {
      const result = await startPasswordReset(previous, form)
      if (!result.codeSent) return result
      setCode("")
      return { notice: "We sent a new code. The one before it no longer works." }
    }
    return finishPasswordReset(previous, form)
  }, {})

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="email" value={email} />

      <CodeSentNote email={email} />
      <CodeInput value={code} onChange={setCode} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">New password</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-describedby="password-hint"
          className={fieldClass}
        />
        <p id="password-hint" className="text-xs text-muted-foreground">
          At least 8 characters.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm">Confirm new password</Label>
        <PasswordInput
          id="confirm"
          name="confirm"
          autoComplete="new-password"
          required
          maxLength={72}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          aria-invalid={confirm !== "" && confirm !== password}
          aria-describedby="confirm-hint"
          className={fieldClass}
        />
        {confirm !== "" && confirm !== password && (
          <p id="confirm-hint" className="text-xs text-destructive">
            The two passwords don&apos;t match yet.
          </p>
        )}
      </div>

      <FormError message={state.error} />
      <FormNotice message={state.notice} />
      <CodeButtons submitLabel="Change password" onBack={onBack} />
    </form>
  )
}
