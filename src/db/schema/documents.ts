import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  fileUrl: text("file_url").notNull(),
  fileSize: integer("file_size"), // bytes
  mimeType: text("mime_type"),
  category: text("category", {
    enum: ["warranty", "manual", "receipt", "permit", "other"],
  })
    .notNull()
    .default("other"),
  uploadStatus: text("upload_status", {
    enum: ["pending", "complete"],
  })
    .notNull()
    .default("complete"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
