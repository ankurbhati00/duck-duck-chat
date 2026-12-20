/**
 * The one admin: the email in ADMIN_EMAIL. They get no limits and paid models.
 * Their account is created by `pnpm db:seed` from ADMIN_EMAIL and ADMIN_PASSWORD,
 * and nobody can sign up with that email, so nobody else can claim it.
 */
export function adminEmail() {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || null
}

export function isAdminEmail(email: string | null | undefined) {
  const admin = adminEmail()
  return admin !== null && email?.trim().toLowerCase() === admin
}
