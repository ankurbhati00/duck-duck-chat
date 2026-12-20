"use client"

import { useRef } from "react"

import { focusComposer } from "@/components/chat/composer"

/**
 * Radix returns focus to a dialog's trigger when it closes. Dialogs opened from
 * the store have no trigger, so this remembers what opened them instead.
 * If that element is gone (a file was removed, say), focus goes to the composer.
 */
export function useRestoreFocus() {
  const opener = useRef<HTMLElement | null>(null)

  return {
    /** Call from onOpenAutoFocus, before focus moves into the dialog. */
    remember() {
      const el = document.activeElement
      opener.current = el instanceof HTMLElement && el !== document.body ? el : null
    },
    onCloseAutoFocus(event: Event) {
      event.preventDefault()
      const el = opener.current
      opener.current = null
      if (el?.isConnected) el.focus()
      else focusComposer()
    },
  }
}
