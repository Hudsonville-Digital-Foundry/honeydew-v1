import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { documents } from "./documents";
import { homes } from "./homes";
import { inventoryItems } from "./inventory";

export const warranties = sqliteTable("warranties", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  inventoryItemId: text("inventory_item_id")
    .notNull()
    .references(() => inventoryItems.id, { onDelete: "cascade" }),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  provider: text("provider"),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  documentId: text("document_id").references(() => documents.id, {
    onDelete: "set null",
  }),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const warrantiesRelations = relations(warranties, ({ one }) => ({
  inventoryItem: one(inventoryItems, {
    fields: [warranties.inventoryItemId],
    references: [inventoryItems.id],
  }),
  home: one(homes, { fields: [warranties.homeId], references: [homes.id] }),
  document: one(documents, { fields: [warranties.documentId], references: [documents.id] }),
}));
