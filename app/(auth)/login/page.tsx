import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { googleEnabled } from "@/auth"
import { AuthShell, OrDivider } from "@/components/auth/auth-shell"
import { EmailForm } from "@/components/auth/email-form"
import { RedirectIfSignedIn } from "@/components/auth/redirect-if-signed-in"
import { GoogleButton } from "@/components/auth/sign-in-options"
import { UrlError } from "@/components/auth/url-error"
import { APP_NAME } from "@/lib/constants"

export const metadata: Metadata = { title: `Sign in to ${APP_NAME}` }

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to get back to your documents."
      footer={
        <>
          New here?{" "}
          <Link href="/signup" className="font-medium text-foreground underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <Suspense fallback={null}>
        <UrlError />
      </Suspense>
      {googleEnabled && (
        <>
          <GoogleButton className="w-full" />
          <OrDivider />
        </>
      )}
      <EmailForm mode="login" />
    </AuthShell>
  )
}
