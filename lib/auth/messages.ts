/**
 * Messages for sign-in problems. The keys are codes set in auth.ts and
 * lib/auth/actions.ts, and NextAuth's error types, which reach the sign-in
 * page as ?error=... after a failed Google sign-in.
 */
const MESSAGES: Record<string, string> = {
  wrong_password:
    "That email and password don't match. Try again, use \"Continue with Google\" if you signed up with Google, or reset your password.",
  email_taken: "An account with this email already exists. Sign in instead.",
  demo_limit: "The demo isn't available right now. Create a free account instead, it takes a few seconds.",
  SignupLimit: "Too many accounts were created from this network today. Try again tomorrow.",
  AccessDenied: "That sign-in wasn't allowed. Try again or use another way in.",
  OAuthAccountNotLinked: "This browser was still signed in to another account. Sign out of it, then try Google again.",
  OAuthCallbackError: "Google sign-in was cancelled or failed. Try again.",
  OAuthSignInError: "Google sign-in was cancelled or failed. Try again.",
  CallbackRouteError: "Signing in failed. Try again.",
  Configuration: "Sign-in isn't set up correctly on the server.",
}

export function messageFor(code: string | undefined | null) {
  return (code && MESSAGES[code]) || "Signing in failed. Try again."
}
