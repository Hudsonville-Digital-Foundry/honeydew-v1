"use client"

import { useTransition } from "react"
import { Switch } from "@/components/ui/switch"
import { updateNotificationPreference } from "@/features/settings/actions"

const toggleItems = [
  {
    key: "notifyTaskAssignments" as const,
    label: "Task assignments",
    description: "Get notified when you are assigned a task",
  },
  {
    key: "notifyMaintenanceReminders" as const,
    label: "Maintenance reminders",
    description: "Get notified about upcoming maintenance",
  },
  {
    key: "notifyMemberActivity" as const,
    label: "Member activity",
    description: "Get notified when members join or make changes",
  },
]

export function NotificationToggles({
  notifyTaskAssignments,
  notifyMaintenanceReminders,
  notifyMemberActivity,
}: {
  notifyTaskAssignments: boolean
  notifyMaintenanceReminders: boolean
  notifyMemberActivity: boolean
}) {
  const [, startTransition] = useTransition()

  const values = {
    notifyTaskAssignments,
    notifyMaintenanceReminders,
    notifyMemberActivity,
  }

  return (
    <div className="flex flex-col gap-4">
      {toggleItems.map((item) => (
        <div
          key={item.key}
          className="flex items-center justify-between rounded-md border px-4 py-3"
        >
          <div>
            <p className="text-sm font-medium">{item.label}</p>
            <p className="text-xs text-muted-foreground">
              {item.description}
            </p>
          </div>
          <Switch
            checked={values[item.key]}
            onCheckedChange={(checked) =>
              startTransition(() =>
                updateNotificationPreference(item.key, checked)
              )
            }
          />
        </div>
      ))}
    </div>
  )
}
