# DuckDuck Chat

A chat assistant that answers questions about your own files. Upload a PDF, a Word document or a
text file, ask about it in plain words, and every answer cites the file and page it came from.

Without files it works as an ordinary AI assistant, for writing, explaining and planning.

## What you can do

- Attach PDFs (`.pdf`), Word documents (`.docx`) and text or Markdown files, and ask about them.
- Ask about several files at once. Follow-up questions such as "what about the second one?" keep
  using the files in the chat.
- Check every source: each `[1]` in an answer is a link. Hover one to read the passage it quotes,
  or click it to open the file at that page.
- Come back later: chats are saved to your account, so they survive a reload and show on any device.
- Pick a model. Free OpenRouter models for everyone; paid models for the admin.
- Try it with no account. The demo comes with a sample report to ask about.

## How it works

This is retrieval-augmented generation (RAG): instead of answering from memory, the model is given
the parts of your files that matter and asked to answer from them.

When a file is uploaded (`app/api/documents/route.ts`):

1. **Read.** The text is extracted on the server: `unpdf` for PDFs, page by page, so each page
   keeps its number; `mammoth` for Word files (`lib/rag/extract.ts`).
2. **Split.** Each page is cut into passages of about 1,000 characters that overlap by 200, ending
   at a sentence or paragraph break where possible, so a sentence cut at a boundary can still be
   found (`lib/rag/chunk.ts`).
3. **Embed.** Each passage is turned into an embedding, a list of numbers that captures its
   meaning, with an OpenRouter embedding model (`lib/rag/embed.ts`).
4. **Store.** The document, its passages and their embeddings go into SQLite, tied to the account
   that uploaded them.

When a question is asked (`app/api/chat/route.ts`):

1. **Search.** The question is embedded the same way and compared, by cosine similarity, with every
   passage the person has stored. Passages from files attached to the current chat always count;
   other files count only when they score above a minimum relevance. The 6 closest are kept
   (`lib/rag/search.ts`).
2. **Answer.** The question is saved, then sent to the chat model with the chat's last few messages
   (read from the database) and those passages, numbered one per file page. The model is told
   to answer from them and cite each one it uses as `[1]`, `[2]` (`lib/rag/prompt.ts`). With no
   relevant passages it answers as a normal assistant.
3. **Stream.** The answer streams back to the browser as newline-delimited JSON. When it's done,
   only the passages the answer actually cited are sent as its sources, and the answer is saved
   with them, even if it was stopped or failed (`lib/chats.ts`).

## Built with

| Part | What it does |
| --- | --- |
| Next.js 16 and React 19 | The pages and the API routes in one TypeScript app, with no separate backend |
| Vercel AI SDK and OpenRouter | Embeddings, and answers streamed from free and paid models through one API key |
| SQLite (libSQL) with Drizzle ORM | Users, documents, passages and their embeddings, and chats; Turso in production |
| NextAuth | Google and email sign-in, the one-click demo, and files private to each account |
| unpdf, mammoth, pdf.js | Text from PDFs and Word files on the server; PDF pages drawn in the browser |
| Zustand | What's on screen: the open chats, attachments and settings |
| Tailwind CSS and shadcn/ui | The interface, in light and dark |

### Why it's built this way

- **Search in plain code, not a vector database.** Each embedding is stored as JSON next to its
  passage, and search compares the question with every passage the person owns. That's fast for
  thousands of passages, easy to read, and needs nothing else to run.
- **One SQLite database.** A file locally and Turso when deployed, with the same code.
- **Answers cite only what they use.** The model numbers its sources, and the app keeps only the
  passages it cited, so every source shown supports the answer.
- **Limits from day one.** The app runs on one OpenRouter key, so every account has allowances and
  every request counts against a daily budget (see [Limits](#limits)).
- **The demo report is generated.** The sample PDF and the text the app searches both come from
  one file, `lib/demo/sales-report.ts`, so the figures in the PDF and in the answers always agree.

## Getting started

1. Install packages: `pnpm install`
2. Copy `.env.example` to `.env.local` and fill in:
   - `OPENROUTER_API_KEY`: your key from [openrouter.ai/keys](https://openrouter.ai/keys). Give it a
     credit limit there, so the app can never spend more than that.
   - `AUTH_SECRET`: any long random string, e.g. from `openssl rand -base64 33`.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the one admin account (no limits, paid models).
   - `GMAIL_USER` and `GMAIL_APP_PASSWORD`: the Gmail account that emails sign-up and
     password-reset codes (see [Email codes](#email-codes)).
3. Create the database: `pnpm db:push`, then the admin account: `pnpm db:seed`
4. Start the app: `pnpm dev`, then open [http://localhost:3000](http://localhost:3000).

## Sign-in

Visitors who aren't signed in see the landing page. There are three ways in:

- **Try the demo**: one click, no account. A temporary guest with 20 questions and 3 uploads,
  deleted after 24 hours. It starts with the FY 2024-25 sales and revenue report of QuickHaat, a
  fictional quick-commerce company: orders, GMV, revenue, categories, cities and margins over six
  pages. The PDF is in `public/samples/`, drawn by `pnpm samples:build` from
  `lib/demo/sales-report.ts`.
- **Email and password**: the sign-up page. A 6-digit code is emailed to the address first, and the
  account is created only once it's entered. 50 questions and 10 uploads a day. "Forgot password?"
  on the sign-in page emails a code too, then asks for the new password twice. It also lets an
  account made with Google add a password. Signing up with an email that already has an account
  says to sign in instead, and a failed sign-in says the same thing whether the email is unknown,
  the password is wrong or the account has no password, so the form doesn't reveal who has an account.
- **Continue with Google**: shown once `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set.
  In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an
  OAuth client ID (type "Web application") with the authorized redirect URI
  `http://localhost:3000/api/auth/callback/google`, plus `https://<your-domain>/api/auth/callback/google`
  once deployed.

Every account's documents are private: search only looks at the signed-in person's files.

**Deleting an account**: "Delete account" in the account menu asks for the account's email, then
for one more confirmation. It deletes the account with every chat, message, file, passage and usage
counter in one transaction (`lib/auth/delete-account.ts`). Demo guests are deleted on their own after
24 hours, and the admin account is managed with `pnpm db:seed`, so neither shows the option.

### Email codes

Codes are sent from a Gmail account with Nodemailer (`lib/email.ts`): free, about 500 emails a day,
no domain needed. The email itself (`lib/email-template.ts`) is drawn in the app's ink-and-pastel
style with plain HTML tables and inline styles, no images, and always in the light theme.

1. On the Gmail account, turn on 2-Step Verification (Google Account → Security).
2. Create an App Password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
3. Set `GMAIL_USER` to the address and `GMAIL_APP_PASSWORD` to the App Password, in `.env.local`
   and in the host's environment. Neither is ever in the code or sent to the browser.

The emails have fixed wording with nothing a visitor typed in them, so the forms can't be used to
send other messages from that address. A code works for 10 minutes and 5 tries, only its bcrypt
hash is stored, and a new one can be asked for once a minute. Codes are capped per network, per inbox
and in total each day (`CODE_EMAILS_PER_IP`, `CODE_EMAILS_PER_ADDRESS`, `CODE_EMAILS_PER_DAY`).

## Limits

`lib/limits.ts` keeps the OpenRouter bill and the free daily requests under control: per-account
allowances, a daily share of requests for all guests and for all users, and per-network caps on new
demos (5 a day), sign-ups (3 a day) and emailed codes (5 a day, 100 a day in total). Every number can be changed with the environment variables
listed in `.env.example`. The admin has no limits. Under `pnpm dev` the per-network and emailed-code
caps are off, since every local visitor shares one address; the allowances and daily pools stay on.

## Project layout

```
app/                 pages, and the API routes under app/api/
components/          the interface: chat/, landing/, auth/, and shadcn/ui parts in ui/
lib/rag/             read, split, embed, search and prompt
lib/db/              the database schema and connection
lib/chats.ts         saving and loading chats
lib/auth/            the signed-in user, sign-in actions, email codes, account deletion and the admin check
lib/email.ts         sending the code emails; lib/email-template.ts draws them
lib/demo/            the demo guest and its sample report
lib/limits.ts        allowances and daily budgets
scripts/             the admin seed and the sample PDF generator
```

## Deploying

The app runs anywhere Node.js does. On Vercel, use a [Turso](https://turso.tech) database:

1. Put the production settings in `.env.production` (never committed): the Turso `DATABASE_URL`
   and `DATABASE_AUTH_TOKEN`, plus the variables from `.env.local` with a new `AUTH_SECRET`.
   Vercel rejects uploads over 4.5 MB, so set `GUEST_MAX_FILE_MB` and `USER_MAX_FILE_MB` to 4.
2. Create the tables and the admin account on Turso: `pnpm db:push:prod`, then `pnpm db:seed:prod`
   (the admin password comes from `.env.local`).
3. Paste `.env.production` into the Vercel project's environment variables and deploy. Put the
   functions in the same region as the database.

`.env.local` sets `DATABASE_URL=file:local.db`, which Next.js reads before `.env.production`, so
`pnpm dev` and `pnpm start` on your machine never touch the production database.

On a host with a persistent disk, such as Railway with a volume, the local SQLite file works as it is.
