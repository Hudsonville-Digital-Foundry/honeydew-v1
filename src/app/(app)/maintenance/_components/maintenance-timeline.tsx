"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, Plus, Clock, AlertTriangle, CalendarDays, Leaf } from "lucide-react"
import { completeMaintenanceItem } from "@/features/maintenance/actions"
import type { MaintenanceItem, MaintenanceItemWithCompletions } from "@/features/maintenance/queries"
import { MaintenanceDetailSheet } from "./maintenance-detail-sheet"
import { CreateMaintenanceDialog } from "./create-maintenance-dialog"

type UrgencyGroup = {
  label: string
  icon: React.ReactNode
  items: MaintenanceItem[]
  className: string
}

function groupByUrgency(items: MaintenanceItem[]): UrgencyGroup[] {
  const now = new Date()
  const oneWeek = new Date(now)
  oneWeek.setDate(oneWeek.getDate() + 7)
  const oneMonth = new Date(now)
  oneMonth.setDate(oneMonth.getDate() + 30)

  const overdue: MaintenanceItem[] = []
  const thisWeek: MaintenanceItem[] = []
  const thisMonth: MaintenanceItem[] = []
  const upcoming: MaintenanceItem[] = []
  const seasonal: MaintenanceItem[] = []

  for (const item of items) {
    if (item.intervalType === "seasonal" && !item.nextDueAt) {
      seasonal.push(item)
    } else if (!item.nextDueAt) {
      upcoming.push(item)
    } else if (item.nextDueAt < now) {
      overdue.push(item)
    } else if (item.nextDueAt < oneWeek) {
      thisWeek.push(item)
    } else if (item.nextDueAt < oneMonth) {
      thisMonth.push(item)
    } else {
      upcoming.push(item)
    }
  }

  return [
    {
      label: "Overdue",
      icon: <AlertTriangle className="size-4" />,
      items: overdue,
      className: "text-red-600 dark:text-red-400",
    },
    {
      label: "Due This Week",
      icon: <Clock className="size-4" />,
      items: thisWeek,
      className: "text-yellow-600 dark:text-yellow-400",
    },
    {
      label: "Due This Month",
      icon: <CalendarDays className="size-4" />,
      items: thisMonth,
      className: "text-blue-600 dark:text-blue-400",
    },
    {
      label: "Upcoming",
      icon: <CalendarDays className="size-4" />,
      items: upcoming,
      className: "text-muted-foreground",
    },
    {
      label: "Seasonal",
      icon: <Leaf className="size-4" />,
      items: seasonal,
      className: "text-green-600 dark:text-green-400",
    },
  ].filter((group) => group.items.length > 0)
}

function formatRelativeDate(date: Date | null): string {
  if (!date) return "No date set"
  const now = new Date()
  const diffMs = date.getTime() - now.getTime()
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays < -1) return `${Math.abs(diffDays)} days overdue`
  if (diffDays === -1) return "1 day overdue"
  if (diffDays === 0) return "Due today"
  if (diffDays === 1) return "Due tomorrow"
  if (diffDays < 7) return `Due in ${diffDays} days`
  if (diffDays < 30) return `Due in ${Math.round(diffDays / 7)} weeks`
  return `Due in ${Math.round(diffDays / 30)} months`
}

const SEASON_LABELS: Record<string, string> = {
  spring: "Spring",
  summer: "Summer",
  fall: "Fall",
  winter: "Winter",
}

export function MaintenanceTimeline({
  items,
  members,
  selectedItem,
  contractors = [],
  linkedContractors = [],
}: {
  items: MaintenanceItem[]
  members: { userId: string; role: string; userName: string }[]
  selectedItem?: MaintenanceItemWithCompletions | null
  contractors?: { id: string; name: string; company: string | null; specialty: string | null }[]
  linkedContractors?: { id: string; name: string }[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [showCreate, setShowCreate] = useState(false)

  const groups = groupByUrgency(items)

  function openDetail(itemId: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("id", itemId)
    router.push(`/maintenance?${params.toString()}`, { scroll: false })
  }

  function handleComplete(e: React.MouseEvent, itemId: string) {
    e.stopPropagation()
    startTransition(async () => {
      await completeMaintenanceItem(itemId)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus data-icon="inline-start" className="size-4" />
          Add Item
        </Button>
      </div>

      {groups.length === 0 && (
        <p className="text-muted-foreground text-sm text-center py-8">
          No maintenance items yet. Add one to get started.
        </p>
      )}

      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-2">
          <div className={`flex items-center gap-2 text-sm font-medium ${group.className}`}>
            {group.icon}
            <span>{group.label}</span>
            <span className="text-muted-foreground font-normal">({group.items.length})</span>
          </div>

          <div className="flex flex-col">
            {group.items.map((item) => (
              <div
                key={item.id}
                onClick={() => openDetail(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    openDetail(item.id)
                  }
                }}
                className="cursor-pointer flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-muted/50 transition-colors w-full group"
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="size-8 p-0 shrink-0"
                  disabled={isPending}
                  onClick={(e) => handleComplete(e, item.id)}
                >
                  <CheckCircle2 className="size-4 text-muted-foreground group-hover:text-green-600 transition-colors" />
                </Button>

                <span className="flex-1 text-sm truncate">{item.title}</span>

                {item.season && (
                  <Badge variant="secondary" className="shrink-0">
                    {SEASON_LABELS[item.season]}
                  </Badge>
                )}

                <span className="text-xs text-muted-foreground shrink-0">
                  {item.intervalType === "seasonal" && !item.nextDueAt
                    ? SEASON_LABELS[item.season ?? ""] ?? "Seasonal"
                    : formatRelativeDate(item.nextDueAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}

      {showCreate && (
        <CreateMaintenanceDialog
          members={members}
          onClose={() => setShowCreate(false)}
        />
      )}

      {selectedItem && (
        <MaintenanceDetailSheet
          key={selectedItem.id}
          item={selectedItem}
          members={members}
          contractors={contractors}
          linkedContractors={linkedContractors}
        />
      )}
    </div>
  )
}
