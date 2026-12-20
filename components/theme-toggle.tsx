"use client"

import { MoonIcon, SunIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toggleTheme } from "@/lib/theme"

export function ThemeToggle() {
  return (
    <Button variant="ghost" size="icon-sm" onClick={toggleTheme} aria-label="Switch light or dark theme">
      <MoonIcon className="dark:hidden" />
      <SunIcon className="hidden dark:block" />
    </Button>
  )
}
