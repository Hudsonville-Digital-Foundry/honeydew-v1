"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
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
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { XIcon } from "lucide-react"
import {
  updateMaintenanceItem,
  deleteMaintenanceItem,
  completeMaintenanceItem,
} from "@/features/maintenance/actions"
import {
  linkContractorToMaintenance,
  unlinkContractorFromMaintenance,
} from "@/features/contractors/actions"
import type { MaintenanceItemWithCompletions } from "@/features/maintenance/queries"
import { toast } from "sonner"

const INTERVAL_LABELS: Record<string, string> = {
  days: "Days",
  months: "Months",
  seasonal: "Seasonal",
}

const SEASON_LABELS: Record<string, string> = {
  spring: "Spring",
  summer: "Summer",
  fall: "Fall",
  winter: "Winter",
}

export function MaintenanceDetailSheet({
  item,
  members,
  contractors = [],
  linkedContractors = [],
}: {
  item: MaintenanceItemWithCompletions
  members: { userId: string; role: string; userName: string }[]
  contractors?: { id: string; name: string; company: string | null; specialty: string | null }[]
  linkedContractors?: { id: string; name: string }[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()
  const [title, setTitle] = useState(item.title)
  const [description, setDescription] = useState(item.description ?? "")
  const [contractorSearch, setContractorSearch] = useState("")

  function close() {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("id")
    router.push(`/maintenance?${params.toString()}`, { scroll: false })
  }

  function handleFieldUpdate(fields: Parameters<typeof updateMaintenanceItem>[1]) {
    startTransition(async () => {
      try {
        await updateMaintenanceItem(item.id, fields)
        toast.success("Saved")
      } catch {
        toast.error("Failed to save")
      }
    })
  }

  function handleDelete() {
    startTransition(async () => {
      await deleteMaintenanceItem(item.id)
      close()
    })
  }

  function handleComplete() {
    startTransition(async () => {
      await completeMaintenanceItem(item.id)
    })
  }

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="sr-only">Maintenance item details</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col overflow-y-auto gap-6 px-4">
          {/* Title */}
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== item.title) {
                handleFieldUpdate({ title })
              }
            }}
            className="text-lg font-semibold border-none shadow-none px-0 focus-visible:ring-0"
          />

          {/* Complete button */}
          <Button onClick={handleComplete} variant="outline" className="w-full">
            Mark as Completed
          </Button>

          {/* Interval type */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Interval Type
            </span>
            <Select
              value={item.intervalType}
              onValueChange={(v) =>
                handleFieldUpdate({
                  intervalType: v as "days" | "months" | "seasonal",
                  intervalValue: v === "seasonal" ? null : (item.intervalValue ?? 30),
                  season: v === "seasonal" ? (item.season ?? "spring") : null,
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(INTERVAL_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Interval value (for days/months) */}
          {item.intervalType !== "seasonal" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Every (number of {item.intervalType})
              </span>
              <Input
                type="number"
                min={1}
                value={item.intervalValue ?? ""}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10)
                  if (val > 0) handleFieldUpdate({ intervalValue: val })
                }}
              />
            </div>
          )}

          {/* Season (for seasonal) */}
          {item.intervalType === "seasonal" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Season
              </span>
              <Select
                value={item.season ?? "spring"}
                onValueChange={(v) =>
                  handleFieldUpdate({
                    season: v as "spring" | "summer" | "fall" | "winter",
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SEASON_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Assignee */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Assignee
            </span>
            <Select
              value={item.assigneeId ?? "unassigned"}
              onValueChange={(v) =>
                handleFieldUpdate({
                  assigneeId: v === "unassigned" ? null : v,
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {members.map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {m.userName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Description
            </span>
            <Textarea
              placeholder="Add a description..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => {
                if (description !== (item.description ?? "")) {
                  handleFieldUpdate({
                    description: description || null,
                  })
                }
              }}
              rows={4}
            />
          </div>

          {/* Contractors */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Contractors
            </span>
            <div className="flex flex-wrap gap-1.5">
              {linkedContractors.map((c) => (
                <Badge key={c.id} variant="outline" className="gap-1 cursor-default">
                  {c.name}
                  <button
                    type="button"
                    aria-label={`Remove contractor ${c.name}`}
                    onClick={() => {
                      startTransition(async () => {
                        await unlinkContractorFromMaintenance(c.id, item.id)
                      })
                    }}
                    className="hover:opacity-70"
                  >
                    <XIcon className="size-2.5" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="relative">
              <Input
                type="text"
                placeholder="Link contractor..."
                value={contractorSearch}
                onChange={(e) => setContractorSearch(e.target.value)}
              />
              {contractorSearch && (() => {
                const filtered = contractors.filter(
                  (c) =>
                    !linkedContractors.some((lc) => lc.id === c.id) &&
                    (c.name.toLowerCase().includes(contractorSearch.toLowerCase()) ||
                      c.company?.toLowerCase().includes(contractorSearch.toLowerCase()) ||
                      c.specialty?.toLowerCase().includes(contractorSearch.toLowerCase()))
                )
                return filtered.length > 0 ? (
                  <div className="absolute top-full left-0 right-0 z-10 mt-1 rounded-md border bg-popover p-1 shadow-md">
                    {filtered.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
                        onClick={() => {
                          setContractorSearch("")
                          startTransition(async () => {
                            await linkContractorToMaintenance(c.id, item.id)
                          })
                        }}
                      >
                        <span>{c.name}</span>
                        {c.specialty && (
                          <span className="text-muted-foreground text-xs">
                            {c.specialty}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                ) : null
              })()}
            </div>
          </div>

          {/* Due date info */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Schedule
            </span>
            <div className="text-sm space-y-1">
              {item.nextDueAt && (
                <p>
                  Next due:{" "}
                  {new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }).format(new Date(item.nextDueAt))}
                </p>
              )}
              {item.lastCompletedAt && (
                <p className="text-muted-foreground">
                  Last completed:{" "}
                  {new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }).format(new Date(item.lastCompletedAt))}
                </p>
              )}
            </div>
          </div>

          {/* Completion history */}
          {item.completions.length > 0 && (() => {
            const memberNames = new Map(members.map(m => [m.userId, m.userName]))
            return (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Completion History
              </span>
              <div className="flex flex-col gap-1">
                {item.completions.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between text-sm text-muted-foreground"
                  >
                    <span>{memberNames.get(c.completedById) ?? "Unknown"}</span>
                    <span>
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      }).format(new Date(c.completedAt))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            )
          })()}

          {/* Footer */}
          <div className="flex items-center justify-between border-t pt-4 mt-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  Delete item
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this maintenance item?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will also delete all completion history. This can&apos;t be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" onClick={handleDelete}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <span className="text-xs text-muted-foreground">
              Created{" "}
              {new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
              }).format(new Date(item.createdAt))}
            </span>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
