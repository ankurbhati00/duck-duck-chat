import type { Chat } from "@/lib/types"

export { cn } from "cn"

/** A chat's title: the start of its first question, on one line. */
export function chatTitle(question: string) {
  const oneLine = question.replace(/\s+/g, " ").trim()
  return oneLine.length > 44 ? `${oneLine.slice(0, 44).trimEnd()}…` : oneLine
}

/** Splits chats (newest first) into the sidebar's sections by the day they were started, leaving out empty ones. */
export function groupChatsByDate(chats: Chat[]) {
  const now = new Date()
  const daysAgo = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days).getTime()
  const sections = [
    { label: "Today", since: daysAgo(0) },
    { label: "Yesterday", since: daysAgo(1) },
    { label: "Previous 7 days", since: daysAgo(7) },
    { label: "Previous 30 days", since: daysAgo(30) },
    { label: "Older", since: -Infinity },
  ]
  return sections
    .map(({ label, since }, i) => {
      const before = i === 0 ? Infinity : sections[i - 1].since
      return { label, chats: chats.filter((c) => c.createdAt >= since && c.createdAt < before) }
    })
    .filter((section) => section.chats.length > 0)
}
