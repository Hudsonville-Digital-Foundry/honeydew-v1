import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core"
import { relations } from "drizzle-orm"
import { homes } from "./homes"

export const maintenanceItems = pgTable("maintenance_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  assigneeId: text("assignee_id"), // nullable — Better Auth user ID
  title: text("title").notNull(),
  description: text("description"),
  intervalType: text("interval_type", {
    enum: ["days", "months", "seasonal"],
  }).notNull(),
  intervalValue: integer("interval_value"), // null when intervalType is "seasonal"
  season: text("season", {
    enum: ["spring", "summer", "fall", "winter"],
  }), // null when intervalType is not "seasonal"
  lastCompletedAt: timestamp("last_completed_at"),
  nextDueAt: timestamp("next_due_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const maintenanceCompletions = pgTable("maintenance_completions", {
  id: uuid("id").primaryKey().defaultRandom(),
  maintenanceItemId: uuid("maintenance_item_id")
    .notNull()
    .references(() => maintenanceItems.id, { onDelete: "cascade" }),
  completedById: text("completed_by_id").notNull(),
  completedAt: timestamp("completed_at").defaultNow().notNull(),
})

export const maintenanceItemsRelations = relations(maintenanceItems, ({ many }) => ({
  completions: many(maintenanceCompletions),
}))

export const maintenanceCompletionsRelations = relations(maintenanceCompletions, ({ one }) => ({
  maintenanceItem: one(maintenanceItems, {
    fields: [maintenanceCompletions.maintenanceItemId],
    references: [maintenanceItems.id],
  }),
}))
