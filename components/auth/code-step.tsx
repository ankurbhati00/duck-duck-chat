"use client"

import { useFormStatus } from "react-dom"
import { REGEXP_ONLY_DIGITS } from "input-otp"

import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"

/**
 * The pieces of the "enter the code we emailed you" step, shared by sign-up
 * and password reset. The form around them sends `intent=resend` for
 * "Send a new code", and no intent (or `verify`) to use the code.
 */

/** Where the code went, and how long it works. */
export function CodeSentNote({ email }: { email: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-heading text-lg font-semibold">Check your email</h2>
      <p className="text-sm text-muted-foreground">
        We sent a 6-digit code to <span className="font-medium break-all text-foreground">{email}</span>. It works for
        10 minutes. If you can&apos;t find it, check your spam folder.
      </p>
    </div>
  )
}

/** Six boxes for the code. Phones offer the code from the email or a text message on their own. */
export function CodeInput({
  value,
  onChange,
  onComplete,
}: {
  value: string
  onChange: (value: string) => void
  onComplete?: () => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="code">Code</Label>
      <InputOTP
        id="code"
        name="code"
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        value={value}
        onChange={onChange}
        onComplete={onComplete}
        autoFocus
        containerClassName="justify-center"
      >
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, index) => (
            <InputOTPSlot key={index} index={index} className="size-11 bg-card text-lg font-semibold" />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </div>
  )
}

/** A short confirmation, e.g. that a new code was sent. */
export function FormNotice({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p role="status" className="rounded-lg border bg-muted/50 px-3 py-2 text-sm">
      {message}
    </p>
  )
}

/** The main button, plus "Use a different email" and "Send a new code". Shows the spinner on the one pressed. */
export function CodeButtons({ submitLabel, onBack }: { submitLabel: string; onBack: () => void }) {
  const { pending, data } = useFormStatus()
  const resending = pending && data?.get("intent") === "resend"

  return (
    <>
      <Button type="submit" name="intent" value="verify" variant="pop" size="lg" disabled={pending} className="mt-1 h-10">
        {pending && !resending && <Spinner data-icon="inline-start" />}
        {submitLabel}
      </Button>
      <div className="flex items-center justify-between gap-2 text-sm">
        <Button type="button" variant="link" size="sm" onClick={onBack} disabled={pending} className="px-0 text-muted-foreground">
          Use a different email
        </Button>
        {/* formNoValidate: asking for a new code shouldn't wait for the other fields to be filled in. */}
        <Button type="submit" name="intent" value="resend" formNoValidate variant="link" size="sm" disabled={pending} className="px-0">
          {resending && <Spinner data-icon="inline-start" />}
          Send a new code
        </Button>
      </div>
    </>
  )
}
