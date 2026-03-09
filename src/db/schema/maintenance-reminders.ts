import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core"
import { maintenanceItems } from "./maintenance"

export const maintenanceRemindersSent = pgTable("maintenance_reminders_sent", {
  id: uuid("id").primaryKey().defaultRandom(),
  maintenanceItemId: uuid("maintenance_item_id")
    .notNull()
    .references(() => maintenanceItems.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["upcoming", "overdue"] }).notNull(),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
})
