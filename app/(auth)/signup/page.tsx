import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { googleEnabled } from "@/auth"
import { AuthShell, OrDivider } from "@/components/auth/auth-shell"
import { RedirectIfSignedIn } from "@/components/auth/redirect-if-signed-in"
import { GoogleButton } from "@/components/auth/sign-in-options"
import { SignupForm } from "@/components/auth/signup-form"
import { UrlError } from "@/components/auth/url-error"
import { APP_NAME } from "@/lib/constants"

export const metadata: Metadata = { title: `Create a ${APP_NAME} account` }

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your account"
      description="Your documents stay private to your account."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
            Sign in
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
      <SignupForm
        google={
          googleEnabled && (
            <>
              <GoogleButton className="w-full" />
              <OrDivider />
            </>
          )
        }
      />
    </AuthShell>
  )
}
