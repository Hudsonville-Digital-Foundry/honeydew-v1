import { pgTable, uuid, text, timestamp, primaryKey } from "drizzle-orm/pg-core"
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

export const taskTags = pgTable("task_tags", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  color: text("color").notNull().default("#6b7280"),
})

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
