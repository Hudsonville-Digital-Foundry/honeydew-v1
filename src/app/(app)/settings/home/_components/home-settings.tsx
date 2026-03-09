"use client"

import { useState, useTransition } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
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
import { updateHome, deleteHome, leaveHome } from "@/features/settings/actions"
import type { homes } from "@/db/schema"

type Home = typeof homes.$inferSelect

export function HomeSettings({
  home,
  isOwner,
}: {
  home: Home
  isOwner: boolean
}) {
  const [, startTransition] = useTransition()
  const [name, setName] = useState(home.name)
  const [address, setAddress] = useState(home.address ?? "")

  return (
    <div className="flex flex-col gap-6 max-w-lg">
      {/* Name */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Home name</label>
        {isOwner ? (
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              if (name.trim() && name !== home.name) {
                startTransition(() => updateHome({ name }))
              }
            }}
          />
        ) : (
          <p className="text-sm">{home.name}</p>
        )}
      </div>

      {/* Address */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Address</label>
        {isOwner ? (
          <Input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onBlur={() => {
              if (address !== (home.address ?? "")) {
                startTransition(() =>
                  updateHome({ address: address || null })
                )
              }
            }}
            placeholder="Enter address"
          />
        ) : (
          <p className="text-sm">{home.address || "No address set"}</p>
        )}
      </div>

      {/* Danger zone */}
      <div className="border-t pt-6 mt-4">
        <h3 className="text-sm font-medium text-destructive mb-3">
          Danger zone
        </h3>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm">
              {isOwner ? "Delete home" : "Leave home"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {isOwner
                  ? "Delete this home?"
                  : "Leave this home?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {isOwner
                  ? "This will permanently delete your home and all associated data including tasks, maintenance items, documents, and contractors. This cannot be undone."
                  : "You will lose access to this home and all its data. You can rejoin if you receive a new invite."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  startTransition(() =>
                    isOwner ? deleteHome() : leaveHome()
                  )
                }}
              >
                {isOwner ? "Delete" : "Leave"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
