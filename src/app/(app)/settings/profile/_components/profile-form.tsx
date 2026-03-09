"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { authClient } from "@/lib/auth-client"
import { toast } from "sonner"

export function ProfileForm({
  user,
}: {
  user: { name: string; email: string }
}) {
  const [name, setName] = useState(user.name)

  async function handleNameBlur() {
    if (name.trim() && name !== user.name) {
      try {
        await authClient.updateUser({ name: name.trim() })
        toast.success("Saved")
      } catch {
        toast.error("Failed to save")
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Name</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleNameBlur}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Email</label>
        <p className="text-sm text-muted-foreground">{user.email}</p>
      </div>
    </div>
  )
}
