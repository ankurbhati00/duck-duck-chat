import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { AuthShell } from "@/components/auth/auth-shell"
import { RedirectIfSignedIn } from "@/components/auth/redirect-if-signed-in"
import { ResetPasswordForm } from "@/components/auth/reset-password-form"
import { APP_NAME } from "@/lib/constants"

export const metadata: Metadata = { title: `Reset your ${APP_NAME} password` }

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      description="We'll email you a code. Enter it here and choose a new password."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <ResetPasswordForm />
    </AuthShell>
  )
}
