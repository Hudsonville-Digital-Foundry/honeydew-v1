import { relations } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";
import { rooms } from "./rooms";
import { tasks } from "./tasks";

export const plants = sqliteTable("plants", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  species: text("species"),
  type: text("type").notNull(),
  location: text("location"),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  zone: text("zone"),
  isEdible: integer("is_edible", { mode: "boolean" }).notNull().default(false),
  isFixture: integer("is_fixture", { mode: "boolean" }).notNull().default(false),
  notes: text("notes"),
  plantedAt: integer("planted_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const plantTasks = sqliteTable(
  "plant_tasks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    plantId: text("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("plant_tasks_uidx").on(table.plantId, table.taskId),
  ],
);

export const plantCareSchedules = sqliteTable("plant_care_schedules", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  plantId: text("plant_id")
    .notNull()
    .references(() => plants.id, { onDelete: "cascade" }),
  careType: text("care_type", {
    enum: [
      "water",
      "fertilize",
      "prune",
      "repot",
      "mow",
      "aerate",
      "weed",
      "harvest",
      "inspect",
      "other",
    ],
  }).notNull(),
  intervalType: text("interval_type", { enum: ["days", "weeks", "months", "seasonal"] }).notNull(),
  intervalValue: integer("interval_value").notNull(),
  season: text("season", { enum: ["spring", "summer", "fall", "winter"] }),
  assignedTo: text("assigned_to"),
  lastCompletedAt: integer("last_completed_at", { mode: "timestamp" }),
  nextDueAt: integer("next_due_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const plantCareCompletions = sqliteTable("plant_care_completions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  scheduleId: text("schedule_id")
    .notNull()
    .references(() => plantCareSchedules.id, { onDelete: "cascade" }),
  completedById: text("completed_by_id").notNull(),
  completedAt: integer("completed_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  notes: text("notes"),
});

export const harvests = sqliteTable("harvests", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  plantId: text("plant_id")
    .notNull()
    .references(() => plants.id, { onDelete: "cascade" }),
  harvestedById: text("harvested_by_id").notNull(),
  harvestedAt: integer("harvested_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  quantity: real("quantity"),
  unit: text("unit", { enum: ["lbs", "oz", "kg", "g", "count", "bunches", "other"] }),
  notes: text("notes"),
});

export const plantsRelations = relations(plants, ({ one, many }) => ({
  home: one(homes, { fields: [plants.homeId], references: [homes.id] }),
  careSchedules: many(plantCareSchedules),
  harvests: many(harvests),
  plantTasks: many(plantTasks),
}));

export const plantTasksRelations = relations(plantTasks, ({ one }) => ({
  plant: one(plants, { fields: [plantTasks.plantId], references: [plants.id] }),
  task: one(tasks, { fields: [plantTasks.taskId], references: [tasks.id] }),
  home: one(homes, { fields: [plantTasks.homeId], references: [homes.id] }),
}));

export const plantCareSchedulesRelations = relations(plantCareSchedules, ({ one, many }) => ({
  plant: one(plants, { fields: [plantCareSchedules.plantId], references: [plants.id] }),
  completions: many(plantCareCompletions),
}));

export const plantCareCompletionsRelations = relations(plantCareCompletions, ({ one }) => ({
  schedule: one(plantCareSchedules, {
    fields: [plantCareCompletions.scheduleId],
    references: [plantCareSchedules.id],
  }),
}));

export const harvestsRelations = relations(harvests, ({ one }) => ({
  plant: one(plants, { fields: [harvests.plantId], references: [plants.id] }),
}));
