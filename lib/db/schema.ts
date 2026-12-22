import type { AdapterAccountType } from "next-auth/adapters"
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core"

import type { AnswerStatus, AttachedFile, DocKind, Source } from "@/lib/types"

/**
 * One row per person who can sign in. NextAuth's Drizzle adapter reads and
 * writes the first five columns; the rest are this app's own.
 */
export const users = sqliteTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  /** Null only for demo guests, who never sign in with an email. */
  email: text("email").unique(),
  emailVerified: integer("email_verified", { mode: "timestamp_ms" }),
  image: text("image"),
  /** bcrypt hash, for people who signed up with email and password. Null for Google-only accounts and guests. */
  passwordHash: text("password_hash"),
  /**
   * "user" for real accounts, "guest" for one-click demo accounts, which are
   * deleted after a day. The admin is the real user whose email is ADMIN_EMAIL.
   */
  role: text("role", { enum: ["user", "guest"] })
    .notNull()
    .default("user"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
})

/** A sign-in method linked to a user, e.g. their Google account. Written by NextAuth. */
export const accounts = sqliteTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => [primaryKey({ columns: [table.provider, table.providerAccountId] })]
)

/**
 * 6-digit codes emailed to prove someone owns an inbox: when signing up with
 * email and password, and when resetting a forgotten password. One row per
 * email and purpose, so a sign-up code can't be used to reset a password.
 * See lib/auth/email-codes.ts.
 */
export const emailCodes = sqliteTable(
  "email_codes",
  {
    email: text("email").notNull(),
    purpose: text("purpose", { enum: ["signup", "reset"] }).notNull(),
    /** bcrypt hash of the code, so the database never holds a working code. */
    codeHash: text("code_hash").notNull(),
    /** Codes entered so far, right or wrong. */
    attempts: integer("attempts").notNull().default(0),
    sentAt: integer("sent_at", { mode: "timestamp_ms" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.email, table.purpose] })]
)

/** One row per uploaded file. Every file belongs to one user and only they can search it. */
export const documents = sqliteTable(
  "documents",
  {
    /** uuid v4, created in the browser when the file is attached. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").$type<DocKind>().notNull(),
    /** File size in bytes. */
    size: integer("size").notNull(),
    /** PDFs only. */
    pageCount: integer("page_count"),
    /** The text read out of the file, so it can be previewed after the browser forgets the file. */
    text: text("text"),
    /** Where the original file can be opened, for the demo's sample files in public/samples. Null for uploads. */
    sourceUrl: text("source_url"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("documents_user_id_idx").on(table.userId)]
)

/**
 * The vector store: every document split into small passages ("chunks"),
 * each saved with its embedding, the list of numbers that captures its meaning.
 */
export const chunks = sqliteTable(
  "chunks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    /** The page the passage came from, so answers can cite it. Null for Word and text files. */
    page: integer("page"),
    /** The passage itself. This is what the model reads when answering. */
    content: text("content").notNull(),
    /** The passage's embedding, used to find passages close to a question. */
    embedding: text("embedding", { mode: "json" }).$type<number[]>().notNull(),
  },
  (table) => [index("chunks_document_id_idx").on(table.documentId)]
)

/** One row per conversation. Only the person who started it can read it. */
export const chats = sqliteTable(
  "chats",
  {
    /** uuid v4, created in the browser when the chat's first question is sent. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** The start of the first question, shown in the sidebar. */
    title: text("title").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("chats_user_id_idx").on(table.userId)]
)

/** Every question and answer in a chat, in the order they were asked. */
export const messages = sqliteTable(
  "messages",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    chatId: text("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    /** Questions only: the files sent with it, kept even if a file is removed later. */
    attachments: text("attachments", { mode: "json" }).$type<AttachedFile[]>(),
    /** Answers only: the passages the answer cited. */
    sources: text("sources", { mode: "json" }).$type<Source[]>(),
    /** Answers only: whether it finished, was stopped, or failed. */
    status: text("status").$type<AnswerStatus>(),
    /** Answers that failed: what went wrong. */
    error: text("error"),
    /** Milliseconds, so a question always sorts before its answer. */
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("messages_chat_id_idx").on(table.chatId, table.createdAt)]
)

/**
 * Counters behind every limit: questions and uploads per user, demo sessions
 * and sign-ups per IP address, and OpenRouter requests per day. Each key names
 * what it counts, e.g. "questions:user:<id>:2026-12-20" (see lib/limits.ts).
 */
export const counters = sqliteTable("counters", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
})
