import { ACCEPTED_FILES } from "@/lib/files"

/**
 * Opens the system file picker. Call it directly from a click handler:
 * browsers only allow the picker in response to a user action.
 */
export function pickFiles(onPick: (files: File[]) => void) {
  const input = document.createElement("input")
  input.type = "file"
  input.multiple = true
  input.accept = ACCEPTED_FILES
  input.addEventListener("change", () => onPick(Array.from(input.files ?? [])), { once: true })
  input.click()
}
