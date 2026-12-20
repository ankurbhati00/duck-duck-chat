"use client"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useChatStore } from "@/lib/stores/chat-store"
import { selectModelName, useModelStore } from "@/lib/stores/model-store"
import { cn } from "@/lib/utils"

/** Picks the model that answers the next question: free ones, plus paid ones for the admin. */
export function ModelPicker() {
  const model = useModelStore((s) => s.model)
  const models = useModelStore((s) => s.models)
  const name = useModelStore(selectModelName)
  const setModel = useModelStore((s) => s.setModel)
  // A saved model that isn't in the list yet still needs an item to show as chosen.
  const listed = models.some((m) => m.id === model)

  return (
    <Select value={model} onValueChange={setModel}>
      <SelectTrigger
        size="sm"
        aria-label="Model"
        className="max-w-44 min-w-0 border-0 bg-transparent px-2 text-xs text-muted-foreground shadow-none hover:bg-muted hover:text-foreground dark:bg-transparent"
      >
        <SelectValue>
          <span className="truncate">{name}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" side="top" align="end" className="max-h-80 min-w-56">
        <SelectGroup>
          <SelectLabel>Models</SelectLabel>
          {!listed && <SelectItem value={model}>{model}</SelectItem>}
          {models.map((m) => (
            <SelectItem key={m.id} value={m.id}>
              {m.name}
              {m.tag && <span className="text-xs text-muted-foreground">{m.tag}</span>}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

/** How many questions the person has left. Hidden until the count loads. */
export function UsageMeter() {
  const usage = useChatStore((s) => s.usage)
  if (!usage) return null

  // The admin has no limits; the meter shows OpenRouter's free requests left for the whole app.
  const allowance = usage.questions ?? usage.requests
  if (!allowance) return null
  const left = Math.max(0, allowance.limit - allowance.used)
  const out = left === 0
  const noun = usage.questions ? "question" : "request"
  const uploadsLeft = usage.uploads ? Math.max(0, usage.uploads.limit - usage.uploads.used) : null

  let detail: string
  if (usage.tier === "admin") {
    detail = `${left} of ${allowance.limit} free OpenRouter requests left today for the whole app. You have no limits. Resets at midnight UTC.`
  } else if (usage.period === "total") {
    detail = `${left} of ${allowance.limit} demo questions and ${uploadsLeft} uploads left. Create a free account for more.`
  } else {
    detail = `${left} of ${allowance.limit} questions and ${uploadsLeft} uploads left today. Resets at midnight UTC.`
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            "shrink-0 rounded-sm px-1 text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
            out ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {out ? (
            "Limit reached"
          ) : (
            <>
              {left}
              <span className="hidden sm:inline">
                {" "}
                {noun}
                {left === 1 ? "" : "s"}
              </span>{" "}
              left
            </>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{detail}</TooltipContent>
    </Tooltip>
  )
}
