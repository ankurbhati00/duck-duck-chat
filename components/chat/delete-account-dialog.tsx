"use client"

import { useActionState, useState } from "react"

import { useAccount } from "@/components/account-provider"
import { FormError } from "@/components/auth/login-form"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { deleteAccount } from "@/lib/auth/actions"
import { useChatStore } from "@/lib/stores/chat-store"

function count(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`
}

/**
 * Deleting the account, in two steps so it can't happen by accident:
 *   1. type the account's email
 *   2. confirm once more; the server checks the email again, deletes the
 *      account with every chat, file and passage in it, and signs out.
 */
export function DeleteAccountDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus?: (event: Event) => void
}) {
  const account = useAccount()
  const chats = useChatStore((s) => s.chats.length)
  const files = useChatStore((s) => s.docs.length)
  const [step, setStep] = useState<"email" | "confirm">("email")
  const [typed, setTyped] = useState("")
  const [state, action, pending] = useActionState(deleteAccount, {})

  const email = account.email ?? ""
  const matches = email !== "" && typed.trim().toLowerCase() === email.toLowerCase()

  function changeOpen(next: boolean) {
    if (pending) return // Deleting: stay open until it's done.
    if (!next) {
      setStep("email")
      setTyped("")
    }
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent showCloseButton={!pending} onCloseAutoFocus={onCloseAutoFocus}>
        {step === "email" ? (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (matches) setStep("confirm")
            }}
          >
            <DialogHeader>
              <DialogTitle>Delete your account</DialogTitle>
              <DialogDescription>
                This deletes your account and everything in it: your chats, the files you added and everything read
                from them. It can&apos;t be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirm-email" className="block leading-normal font-normal">
                To confirm, type <span className="font-semibold break-all">{email}</span>
              </Label>
              <Input
                id="confirm-email"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                type="email"
                autoComplete="off"
                spellCheck={false}
                autoFocus
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" variant="destructive" disabled={!matches}>
                Continue
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form action={action} className="flex flex-col gap-4">
            {/* Checked again on the server, against the signed-in account. */}
            <input type="hidden" name="email" value={typed} />
            <DialogHeader>
              <DialogTitle>Delete everything for good?</DialogTitle>
              <DialogDescription>
                {email}, {count(chats, "chat")} and {count(files, "file")} will be deleted now. There&apos;s no way to
                get them back.
              </DialogDescription>
            </DialogHeader>
            <FormError message={state.error} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStep("email")} disabled={pending}>
                Back
              </Button>
              <Button type="submit" variant="destructive" disabled={pending} autoFocus>
                {pending && <Spinner data-icon="inline-start" />}
                {pending ? "Deleting…" : "Delete my account"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
