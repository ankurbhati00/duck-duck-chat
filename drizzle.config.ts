import { defineConfig } from "drizzle-kit"

// `pnpm db:push` creates or updates the tables in local.db from lib/db/schema.ts,
// and `pnpm db:push:prod` in the Turso database named in .env.production.
// `pnpm db:studio` opens a browser view of the data.
const url = process.env.DATABASE_URL ?? "file:local.db"
if (!url) throw new Error("DATABASE_URL is empty. Fill it in .env.production with your Turso database URL.")

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "turso",
  dbCredentials: { url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined },
})
