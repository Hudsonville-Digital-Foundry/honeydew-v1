"use client";

import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  type NotificationCategory,
  type NotificationChannel,
} from "@honeydew/core";
import { Card, Switch } from "@honeydew/ui";
import {
  useNotificationPreferences,
  useUpdateNotificationPreference,
} from "@/lib/hooks/notifications";

const CATEGORY_LABELS: Record<NotificationCategory, { title: string; body: string }> = {
  task_due: { title: "Tasks due", body: "When a task hits its due date or becomes overdue." },
  maintenance_due: {
    title: "Maintenance due",
    body: "When a maintenance item is ready to do.",
  },
  invitation: {
    title: "Household invitations",
    body: "When someone invites you to a household, or accepts your invite.",
  },
  weekly_digest: {
    title: "Weekly digest",
    body: "A Monday morning summary of the week ahead.",
  },
  member_activity: {
    title: "Member activity",
    body: "When other people in your household add or finish things.",
  },
};

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  in_app: "In-app",
  push: "Push",
  email: "Email",
};

export function PreferencesForm() {
  const { data, isLoading } = useNotificationPreferences();
  const update = useUpdateNotificationPreference();

  if (isLoading || !data) {
    return <Card className="p-6 text-sm text-muted-foreground">Loading preferences…</Card>;
  }

  return (
    <div className="flex flex-col gap-3">
      {NOTIFICATION_CATEGORIES.map((category) => {
        const row = data.categories.find((c) => c.category === category);
        const channels = row?.channels ?? { in_app: true, push: false, email: false };
        const labels = CATEGORY_LABELS[category];
        return (
          <Card key={category} className="p-4">
            <div className="mb-3 flex flex-col gap-0.5">
              <span className="text-sm font-medium">{labels.title}</span>
              <span className="text-xs text-muted-foreground">{labels.body}</span>
            </div>
            <div className="flex flex-wrap gap-4">
              {NOTIFICATION_CHANNELS.map((channel) => {
                const switchId = `pref-${category}-${channel}`;
                return (
                  <div key={channel} className="flex items-center gap-2 text-sm">
                    <Switch
                      id={switchId}
                      checked={channels[channel]}
                      onCheckedChange={(enabled) => update.mutate({ category, channel, enabled })}
                    />
                    <label htmlFor={switchId} className="cursor-pointer">
                      {CHANNEL_LABELS[channel]}
                    </label>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
