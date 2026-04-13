import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { documents } from "./documents";
import { homes } from "./homes";

export const documentLinks = sqliteTable("document_links", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  /** 'task' | 'maintenance_item' | 'contractor' */
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
