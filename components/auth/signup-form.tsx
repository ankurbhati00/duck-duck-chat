"use client"

import {
  useActionState,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react"

import { CodeButtons, CodeInput, CodeSentNote, FormNotice } from "@/components/auth/code-step"
import { fieldClass, FormError } from "@/components/auth/login-form"
import { PasswordInput } from "@/components/auth/password-input"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { finishSignup, startSignup, type CodeFormState } from "@/lib/auth/actions"

type Details = { name: string; email: string; password: string }

/**
 * Sign-up with email in two steps: name, email and password, then the 6-digit
 * code emailed to that address. `google` ("Continue with Google") shows on the
 * first step only.
 */
export function SignupForm({ google }: { google?: ReactNode }) {
  // Kept here, not just in the fields, so the code step can send them again together with the code.
  const [details, setDetails] = useState<Details>({ name: "", email: "", password: "" })
  const [codeSent, setCodeSent] = useState(false)

  if (codeSent) return <CodeStep details={details} onBack={() => setCodeSent(false)} />
  return (
    <>
      {google}
      <DetailsStep details={details} onChange={setDetails} onCodeSent={() => setCodeSent(true)} />
    </>
  )
}

/** Step 1: the details. Submitting emails the code; no account is made yet. */
function DetailsStep({
  details,
  onChange,
  onCodeSent,
}: {
  details: Details
  onChange: Dispatch<SetStateAction<Details>>
  onCodeSent: () => void
}) {
  const [state, action, pending] = useActionState(async (previous: CodeFormState, form: FormData) => {
    const result = await startSignup(previous, form)
    if (result.codeSent) onCodeSent()
    return result
  }, {})

  /** The props that tie a field to `details`. */
  const field = (key: keyof Details) => ({
    id: key,
    name: key,
    value: details[key],
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value
      onChange((current) => ({ ...current, [key]: value }))
    },
    className: fieldClass,
  })

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input {...field("name")} autoComplete="name" required maxLength={60} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input {...field("email")} type="email" autoComplete="email" required aria-describedby="email-hint" />
        <p id="email-hint" className="text-xs text-muted-foreground">
          We&apos;ll email you a code to confirm it&apos;s yours.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          {...field("password")}
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          aria-describedby="password-hint"
        />
        <p id="password-hint" className="text-xs text-muted-foreground">
          At least 8 characters.
        </p>
      </div>

      <FormError message={state.error} />

      <Button type="submit" variant="pop" size="lg" disabled={pending} className="mt-1 h-10">
        {pending && <Spinner data-icon="inline-start" />}
        {pending ? "Sending the code…" : "Continue"}
      </Button>
    </form>
  )
}

type CodeState = CodeFormState & { notice?: string }

/** Step 2: the code from the email. A full code submits by itself; the account is made when it's right. */
function CodeStep({ details, onBack }: { details: Details; onBack: () => void }) {
  const [code, setCode] = useState("")
  const formRef = useRef<HTMLFormElement>(null)

  // One form, two buttons: "Create account" uses the code, "Send a new code" emails another.
  const [state, action] = useActionState(async (previous: CodeState, form: FormData): Promise<CodeState> => {
    if (form.get("intent") === "resend") {
      const result = await startSignup(previous, form)
      if (!result.codeSent) return result
      setCode("")
      return { notice: "We sent a new code. The one before it no longer works." }
    }
    const result = await finishSignup(previous, form)
    if (result.error) setCode("")
    return result
  }, {})

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4">
      {/* Sent again with the code: the account is made from these once the code is right. */}
      <input type="hidden" name="name" value={details.name} />
      <input type="hidden" name="email" value={details.email} />
      <input type="hidden" name="password" value={details.password} />

      <CodeSentNote email={details.email} />
      <CodeInput value={code} onChange={setCode} onComplete={() => formRef.current?.requestSubmit()} />
      <FormError message={state.error} />
      <FormNotice message={state.notice} />
      <CodeButtons submitLabel="Create account" onBack={onBack} />
    </form>
  )
}
