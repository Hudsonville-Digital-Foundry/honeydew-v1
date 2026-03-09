"use client"

import { useState, useTransition } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { inviteMember } from "@/features/settings/actions"
import { toast } from "sonner"

export function InviteForm() {
  const [, startTransition] = useTransition()
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<"member" | "guest">("member")

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    startTransition(async () => {
      try {
        await inviteMember(email, role)
        setEmail("")
        toast.success("Invite sent")
      } catch {
        toast.error("Failed to send invite")
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Invite a member</h3>
      <div className="flex gap-2">
        <Input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1"
        />
        <Select value={role} onValueChange={(v) => setRole(v as "member" | "guest")}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="member">Member</SelectItem>
            <SelectItem value="guest">Guest</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" size="sm" disabled={!email.trim()}>
          Send Invite
        </Button>
      </div>
    </form>
  )
}
