"use client"

import { useTransition } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { updateMemberRole, removeMember } from "@/features/settings/actions"

type Member = {
  userId: string
  role: string
  createdAt: Date
  homeId: string
  userName: string
  userEmail: string
}

export function MemberList({
  members,
  isOwner,
  currentUserId,
}: {
  members: Member[]
  isOwner: boolean
  currentUserId: string
}) {
  const [, startTransition] = useTransition()

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Members</h3>
      <div className="flex flex-col gap-2">
        {members.map((member) => {
          const isCurrentUser = member.userId === currentUserId
          const isMemberOwner = member.role === "owner"

          return (
            <div
              key={member.userId}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <span className="text-sm font-medium">
                    {member.userName}
                    {isCurrentUser && (
                      <span className="text-xs text-muted-foreground font-normal ml-1">(you)</span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">{member.userEmail}</span>
                </div>
                {isOwner && !isMemberOwner && !isCurrentUser ? (
                  <Select
                    value={member.role}
                    onValueChange={(v) =>
                      startTransition(() =>
                        updateMemberRole(member.userId, v as "member" | "guest")
                      )
                    }
                  >
                    <SelectTrigger className="h-7 w-24 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="guest">Guest</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge variant="secondary" className="text-xs">
                    {member.role}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isOwner && !isMemberOwner && !isCurrentUser && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="text-destructive">
                        Remove
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remove this member?</AlertDialogTitle>
                        <AlertDialogDescription>
                          They will lose access to this home. They can rejoin if you send a new invite.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          variant="destructive"
                          onClick={() =>
                            startTransition(() => removeMember(member.userId))
                          }
                        >
                          Remove
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
