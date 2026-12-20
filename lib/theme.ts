"use client"

import { useSyncExternalStore } from "react"

import { THEME_KEY } from "@/lib/theme-script"

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  })
  return () => observer.disconnect()
}

export function useIsDark() {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false
  )
}

export function toggleTheme() {
  const root = document.documentElement
  const dark = !root.classList.contains("dark")
  root.classList.toggle("dark", dark)
  root.style.colorScheme = dark ? "dark" : "light"
  try {
    window.localStorage.setItem(THEME_KEY, dark ? "dark" : "light")
  } catch {
    // The choice still applies until the page reloads.
  }
}
