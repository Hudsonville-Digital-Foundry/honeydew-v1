import { pgTable, uuid, text, timestamp, primaryKey, uniqueIndex } from "drizzle-orm/pg-core"
import { relations, sql } from "drizzle-orm"
import { homes } from "./homes"

export const tasks = pgTable("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  assigneeId: text("assignee_id"), // nullable — Better Auth user ID
  title: text("title").notNull(),
  description: text("description"),
  status: text("status", {
    enum: ["todo", "in_progress", "waiting", "done"],
  })
    .notNull()
    .default("todo"),
  priority: text("priority", {
    enum: ["none", "low", "medium", "high"],
  })
    .notNull()
    .default("none"),
  dueDate: timestamp("due_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const taskTags = pgTable(
  "task_tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    homeId: uuid("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull().default("#6b7280"),
  },
  (t) => [
    uniqueIndex("task_tags_home_id_name_unique").on(
      t.homeId,
      sql`lower(${t.name})`
    ),
  ]
)

export const taskTagMap = pgTable(
  "task_tag_map",
  {
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => taskTags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.tagId] })]
)

export const tasksRelations = relations(tasks, ({ many }) => ({
  taskTagMaps: many(taskTagMap),
}))

export const taskTagsRelations = relations(taskTags, ({ many }) => ({
  taskTagMaps: many(taskTagMap),
}))

export const taskTagMapRelations = relations(taskTagMap, ({ one }) => ({
  task: one(tasks, {
    fields: [taskTagMap.taskId],
    references: [tasks.id],
  }),
  tag: one(taskTags, {
    fields: [taskTagMap.tagId],
    references: [taskTags.id],
  }),
}))
