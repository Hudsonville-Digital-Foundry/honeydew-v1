import { getUserPreferences } from "@/features/settings/queries"
import { NotificationToggles } from "./_components/notification-toggles"

export default async function NotificationsSettingsPage() {
  const preferences = await getUserPreferences()

  return (
    <div className="max-w-lg">
      <NotificationToggles
        notifyTaskAssignments={preferences?.notifyTaskAssignments ?? true}
        notifyMaintenanceReminders={preferences?.notifyMaintenanceReminders ?? true}
        notifyMemberActivity={preferences?.notifyMemberActivity ?? true}
      />
    </div>
  )
}
