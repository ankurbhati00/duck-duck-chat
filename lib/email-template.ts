import { APP_NAME } from "@/lib/constants"

/**
 * The code email, drawn in the app's ink-and-pastel style: warm paper, ink
 * borders, pastel paper tags, and the code in a green "pop" box like the
 * app's main buttons.
 *
 * Email apps don't support CSS variables, web layouts or images reliably, so
 * this uses what they do: tables for layout, inline styles, hex colours copied
 * from app/globals.css, and no images at all (nothing to be blocked). Where an
 * app can't do something it falls back quietly: Gmail draws the logo's tags
 * straight instead of tilted, Outlook drops the rounded corners.
 *
 * It is always light, like the app's light theme: the email says so
 * ("color-scheme: light only"), so apps that respect that don't recolour it.
 *
 * Everything here is fixed text plus the 6-digit code: nothing a visitor typed
 * goes into the email.
 */

/** Light theme colours from app/globals.css. */
const C = {
  paper: "#f4ebe0", // --sidebar: the page behind the card
  card: "#fbf7f1",
  ink: "#1d1b18",
  body: "#34302b", // --secondary-foreground
  muted: "#6f6961",
  border: "#ddd3c5",
  pop: "#cfe3b2",
  peach: "#fcd4ad", // --tile-pdf
  blue: "#a9c5e8", // --tile-word
  lavender: "#cbbae6", // --tile-text
}

const MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
const SANS = "'Instrument Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

/** What each kind of code is for. */
const PURPOSE = {
  signup: {
    label: "Sign-up",
    labelColor: C.blue,
    heading: "Here's your code",
    what: "sign-up code",
    use: `Enter it on the sign-up page to create your ${APP_NAME} account.`,
    ignore: "Didn't ask for this? You can ignore this email: no account is created without the code.",
  },
  reset: {
    label: "Password reset",
    labelColor: C.peach,
    heading: "Reset your password",
    what: "password reset code",
    use: "Enter it on the reset page, then choose a new password.",
    ignore: "Didn't ask for this? You can ignore this email: your password stays as it is.",
  },
} as const

export type CodeEmailPurpose = keyof typeof PURPOSE

/** One of the logo's paper tags: a pastel label with an ink border and a hard shadow. */
function tag(text: string, background: string, tilt: number) {
  return `<span style="display:inline-block;transform:rotate(${tilt}deg);background:${background};border:1.5px solid ${C.ink};border-radius:6px;box-shadow:1px 2px 0 ${C.ink};padding:1px 7px;margin-right:4px;font-family:${MONO};font-size:15px;line-height:22px;font-weight:700;letter-spacing:-0.02em;color:${C.ink};">${text}</span>`
}

/** The app's wordmark, as in components/chat/brand.tsx: "Duck" "Duck" and "Chat" in a speech bubble. */
function wordmark() {
  return [
    tag("Duck", C.peach, -3),
    tag("Duck", C.blue, 2),
    // A speech bubble: rounded, with one sharp corner where its tail would be.
    `<span style="display:inline-block;background:${C.pop};border:1.5px solid ${C.ink};border-radius:9px 9px 9px 2px;box-shadow:1px 2px 0 ${C.ink};padding:1px 9px;margin-left:2px;font-family:${MONO};font-size:15px;line-height:22px;font-weight:700;letter-spacing:-0.02em;color:${C.ink};">Chat</span>`,
  ].join("")
}

/** Styles some apps read: always light, and a tighter layout on small screens. */
const STYLE = `
  :root { color-scheme: light only; supported-color-schemes: light; }
  @media (max-width: 520px) {
    .card-cell { padding: 28px 22px !important; }
    .code { font-size: 30px !important; letter-spacing: 8px !important; }
  }
`

/** The subject, the plain-text version and the HTML version of a code email. */
export function codeEmail(purpose: CodeEmailPurpose, code: string, minutes: number) {
  const p = PURPOSE[purpose]
  const subject = `${code} is your ${APP_NAME} ${p.what}`

  const text = [
    APP_NAME,
    "",
    `Your ${p.what}: ${code}`,
    "",
    `${p.use} It works for ${minutes} minutes and can be used once.`,
    "",
    p.ignore,
  ].join("\n")

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${subject}</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">
<style>${STYLE}</style>
</head>
<body style="margin:0;padding:0;background:${C.paper};-webkit-text-size-adjust:100%;">
<!-- Inbox preview text; the spacing characters keep the rest of the email out of the preview. -->
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your code is ${code}. It works for ${minutes} minutes.${"&#8203;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.paper};">
<tr><td align="center" style="padding:40px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td style="padding:0 4px 20px;">${wordmark()}</td></tr>
    <tr><td class="card-cell" style="background:${C.card};border:1px solid ${C.border};border-radius:18px;padding:36px 34px;">
      <span style="display:inline-block;background:${p.labelColor};border:1.3px solid ${C.ink};border-radius:6px;box-shadow:1px 1.5px 0 ${C.ink};padding:2px 8px;font-family:${MONO};font-size:11px;line-height:16px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${C.ink};">${p.label}</span>
      <h1 style="margin:18px 0 10px;font-family:${MONO};font-size:24px;line-height:1.2;font-weight:700;letter-spacing:-0.03em;color:${C.ink};">${p.heading}</h1>
      <p style="margin:0 0 26px;font-family:${SANS};font-size:16px;line-height:1.6;color:${C.body};">${p.use}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" class="code" style="background:${C.pop};border:1.5px solid ${C.ink};border-radius:14px;box-shadow:2px 3px 0 ${C.ink};padding:18px 8px 18px 18px;font-family:${MONO};font-size:36px;line-height:1.1;font-weight:700;letter-spacing:12px;color:${C.ink};">${code}</td></tr>
      </table>
      <p style="margin:16px 0 0;font-family:${MONO};font-size:12px;line-height:1.5;text-align:center;color:${C.muted};">Works&nbsp;for&nbsp;${minutes}&nbsp;minutes &middot; Use&nbsp;it&nbsp;once</p>
      <hr style="margin:28px 0 20px;border:0;border-top:1.5px dashed ${C.border};">
      <p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted};">${p.ignore}</p>
    </td></tr>
    <tr><td style="padding:22px 4px 0;font-family:${MONO};font-size:11px;line-height:1.7;color:${C.muted};">
      <span style="color:${C.ink};font-weight:700;">${APP_NAME}</span> &middot; Ask your files anything. Every answer shows its page.<br>
      You got this email because this address was entered on ${APP_NAME}.
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`

  return { subject, text, html }
}
