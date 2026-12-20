export { cn } from "cn"

/** A chat's title: the start of its first question, on one line. */
export function chatTitle(question: string) {
  const oneLine = question.replace(/\s+/g, " ").trim()
  return oneLine.length > 44 ? `${oneLine.slice(0, 44).trimEnd()}…` : oneLine
}
