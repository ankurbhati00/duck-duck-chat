import "server-only"

import nodemailer from "nodemailer"

import { APP_NAME } from "@/lib/constants"
import { codeEmail, type CodeEmailPurpose } from "@/lib/email-template"

/**
 * Sends the app's emails (codes for signing up and resetting a password) from a Gmail account,
 * with Nodemailer. Free, about 500 emails a day.
 *
 * Both settings live only in .env.local / the host's environment, never in the
 * code: GMAIL_USER is the sending address, and GMAIL_APP_PASSWORD is an App
 * Password made for this app (Google Account → Security → 2-Step Verification →
 * App passwords), not the account's real password. It is read only here, on
 * the server, and can be revoked at any time without changing anything else.
 */
const user = process.env.GMAIL_USER?.trim()
// Google shows App Passwords in groups of four ("abcd efgh ijkl mnop"); the spaces aren't part of it.
const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "")

/** Whether sending is set up. Without it, email sign-up and password resets can't send codes. */
const emailEnabled = Boolean(user && pass)

const transport = nodemailer.createTransport({
  service: "Gmail",
  auth: { user, pass },
  // Someone is waiting on the sign-up form: give up after seconds, not Nodemailer's default 2 minutes.
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 15_000,
})

/**
 * Emails a 6-digit code, drawn by lib/email-template.ts. The wording is fixed
 * and nothing a visitor typed goes into it (not even their name), so the forms
 * can't be used to send other messages from this address.
 */
export async function sendCodeEmail(purpose: CodeEmailPurpose, to: string, code: string, minutes: number) {
  if (!emailEnabled) throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD aren't set, so codes can't be emailed.")
  const { subject, text, html } = codeEmail(purpose, code, minutes)
  await transport.sendMail({ from: { name: APP_NAME, address: user! }, to, subject, text, html })
}
