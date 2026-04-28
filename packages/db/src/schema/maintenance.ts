import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homeCarePlanInstallations } from "./care-plans";
import { contractors } from "./contractors";
import { homes } from "./homes";
import { inventoryItems } from "./inventory";

export const maintenanceItems = sqliteTable("maintenance_items", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  intervalType: text("interval_type", { enum: ["days", "weeks", "months", "seasonal"] }).notNull(),
  intervalValue: integer("interval_value").notNull(),
  season: text("season", { enum: ["spring", "summer", "fall", "winter"] }),
  lastCompletedAt: integer("last_completed_at", { mode: "timestamp" }),
  nextDueAt: integer("next_due_at", { mode: "timestamp" }),
  category: text("category"),
  assignedTo: text("assigned_to"),
  contractorId: text("contractor_id").references(() => contractors.id, {
    onDelete: "set null",
  }),
  installationId: text("installation_id").references(() => homeCarePlanInstallations.id, {
    onDelete: "set null",
  }),
  inventoryItemId: text("inventory_item_id").references(() => inventoryItems.id, {
    onDelete: "set null",
  }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const maintenanceCompletions = sqliteTable("maintenance_completions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  itemId: text("item_id")
    .notNull()
    .references(() => maintenanceItems.id, { onDelete: "cascade" }),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  completedById: text("completed_by_id").notNull(),
  completedAt: integer("completed_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  cost: integer("cost"),
  contractorId: text("contractor_id").references(() => contractors.id, {
    onDelete: "set null",
  }),
  notes: text("notes"),
});

export const maintenanceItemsRelations = relations(maintenanceItems, ({ one, many }) => ({
  home: one(homes, { fields: [maintenanceItems.homeId], references: [homes.id] }),
  completions: many(maintenanceCompletions),
  installation: one(homeCarePlanInstallations, {
    fields: [maintenanceItems.installationId],
    references: [homeCarePlanInstallations.id],
  }),
}));

export const maintenanceCompletionsRelations = relations(maintenanceCompletions, ({ one }) => ({
  item: one(maintenanceItems, {
    fields: [maintenanceCompletions.itemId],
    references: [maintenanceItems.id],
  }),
}));
