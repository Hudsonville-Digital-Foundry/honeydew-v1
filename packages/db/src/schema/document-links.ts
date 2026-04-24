import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { documents } from "./documents";
import { homes } from "./homes";

export const documentLinks = sqliteTable(
  "document_links",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    /** 'task' | 'maintenance_item' | 'contractor' | 'plant' | 'inventory_item' | 'electrical_panel' | 'electrical_circuit' | 'lv_cabinet' | 'lv_run' | 'av_zone' | 'av_speaker' | 'control_system' */
    entityType: text("entity_type", {
      enum: [
        "task",
        "maintenance_item",
        "contractor",
        "plant",
        "inventory_item",
        "electrical_panel",
        "electrical_circuit",
        "lv_cabinet",
        "lv_run",
        "av_zone",
        "av_speaker",
        "control_system",
      ],
    }).notNull(),
    entityId: text("entity_id").notNull(),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("document_links_doc_entity_uidx").on(
      table.documentId,
      table.entityType,
      table.entityId,
    ),
  ],
);

export const documentLinksRelations = relations(documentLinks, ({ one }) => ({
  document: one(documents, {
    fields: [documentLinks.documentId],
    references: [documents.id],
  }),
  home: one(homes, {
    fields: [documentLinks.homeId],
    references: [homes.id],
  }),
}));
