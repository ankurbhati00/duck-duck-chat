"use client"

import { useState, type ComponentProps } from "react"
import { EyeIcon, EyeOffIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/** A password field with an eye button that shows or hides what's typed. Takes the same props as `Input`. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      {/* Edge adds its own eye button to password fields; hide it so there's only one. */}
      <Input {...props} type={visible ? "text" : "password"} className={cn(className, "pr-10 [&::-ms-reveal]:hidden")} />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute top-1.5 right-1.5 text-muted-foreground"
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </Button>
    </div>
  )
}
