import "server-only"

import { drizzle } from "drizzle-orm/libsql"

import * as schema from "@/lib/db/schema"

/**
 * The app's database: a single SQLite file, local.db, in the project folder.
 * In production, DATABASE_URL and DATABASE_AUTH_TOKEN point it at Turso instead.
 */
export const db = drizzle({
  connection: { url: process.env.DATABASE_URL ?? "file:local.db", authToken: process.env.DATABASE_AUTH_TOKEN },
  schema,
})
