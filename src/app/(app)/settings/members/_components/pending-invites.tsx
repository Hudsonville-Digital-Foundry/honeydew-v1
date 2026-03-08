"use client"

import { useTransition } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { revokeInvite } from "@/features/settings/actions"
import type { invites } from "@/db/schema"

type Invite = typeof invites.$inferSelect

export function PendingInvites({ invites: pendingInvites }: { invites: Invite[] }) {
  const [, startTransition] = useTransition()

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Pending invites</h3>
      <div className="flex flex-col gap-2">
        {pendingInvites.map((invite) => {
          const expired = invite.expiresAt < new Date()
          return (
            <div
              key={invite.id}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm">{invite.email}</span>
                <Badge variant="secondary" className="text-xs">
                  {invite.role}
                </Badge>
                {expired && (
                  <Badge variant="destructive" className="text-xs">
                    Expired
                  </Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  startTransition(() => revokeInvite(invite.id))
                }
              >
                Revoke
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
