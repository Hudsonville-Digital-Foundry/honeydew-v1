import { pgTable, uuid, text, boolean, timestamp, unique } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const userPreferences = pgTable(
  "user_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    homeId: uuid("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    notifyTaskAssignments: boolean("notify_task_assignments").notNull().default(true),
    notifyMaintenanceReminders: boolean("notify_maintenance_reminders").notNull().default(true),
    notifyMemberActivity: boolean("notify_member_activity").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [unique().on(t.userId, t.homeId)]
)
