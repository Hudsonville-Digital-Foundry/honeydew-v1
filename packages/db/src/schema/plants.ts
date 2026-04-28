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
  (table) => [uniqueIndex("plant_tasks_uidx").on(table.plantId, table.taskId)],
);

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
  harvests: many(harvests),
  plantTasks: many(plantTasks),
}));

export const plantTasksRelations = relations(plantTasks, ({ one }) => ({
  plant: one(plants, { fields: [plantTasks.plantId], references: [plants.id] }),
  task: one(tasks, { fields: [plantTasks.taskId], references: [tasks.id] }),
  home: one(homes, { fields: [plantTasks.homeId], references: [homes.id] }),
}));

export const harvestsRelations = relations(harvests, ({ one }) => ({
  plant: one(plants, { fields: [harvests.plantId], references: [plants.id] }),
}));
