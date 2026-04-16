import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const documents = sqliteTable("documents", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  uploadedById: text("uploaded_by_id").notNull(),
  name: text("name").notNull(),
  size: integer("size").notNull(),
  mimeType: text("mime_type").notNull(),
  /** R2 object key, e.g. homes/{homeId}/docs/{id}/{filename} */
  storageKey: text("storage_key").notNull(),
  category: text("category", {
    enum: ["warranty", "manual", "lease", "insurance", "receipt", "inspection", "permit", "other"],
  }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const documentsRelations = relations(documents, ({ one }) => ({
  home: one(homes, { fields: [documents.homeId], references: [homes.id] }),
}));
