// Creates (or updates) the admin account from ADMIN_EMAIL and ADMIN_PASSWORD.
// Run it with `pnpm db:seed` after `pnpm db:push`, and with `pnpm db:seed:prod`
// after `pnpm db:push:prod` for the Turso database in .env.production. Running
// it again changes the password to the current ADMIN_PASSWORD. Only a bcrypt
// hash of the password is stored.
import { createClient } from "@libsql/client"
import bcrypt from "bcryptjs"

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD
if (!email || !password) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env.local first.")
  process.exit(1)
}
if (password.length < 8) {
  console.error("ADMIN_PASSWORD needs at least 8 characters.")
  process.exit(1)
}

if (process.env.DATABASE_URL === "") {
  console.error("DATABASE_URL is empty. Fill it in .env.production with your Turso database URL.")
  process.exit(1)
}

const db = createClient({
  url: process.env.DATABASE_URL ?? "file:local.db",
  authToken: process.env.DATABASE_AUTH_TOKEN,
})

const passwordHash = await bcrypt.hash(password, 10)
await db.execute({
  sql: `INSERT INTO users (id, name, email, password_hash, role, created_at)
        VALUES (?, 'Admin', ?, ?, 'user', unixepoch())
        ON CONFLICT (email) DO UPDATE SET password_hash = excluded.password_hash`,
  args: [crypto.randomUUID(), email, passwordHash],
})
console.log(`Admin account ready: ${email}`)
