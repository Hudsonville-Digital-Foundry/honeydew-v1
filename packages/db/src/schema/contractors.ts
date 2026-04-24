import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const contractors = sqliteTable("contractors", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  company: text("company"),
  phone: text("phone"),
  email: text("email"),
  specialty: text("specialty"),
  notes: text("notes"),
  lastServiceDate: integer("last_service_date", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const contractorLinks = sqliteTable(
  "contractor_links",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    contractorId: text("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
    entityType: text("entity_type", {
      enum: [
        "task",
        "maintenance_item",
        "inventory_item",
        "electrical_panel",
        "lv_cabinet",
        "av_zone",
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
    uniqueIndex("contractor_links_uidx").on(table.contractorId, table.entityType, table.entityId),
  ],
);

export const contractorsRelations = relations(contractors, ({ one }) => ({
  home: one(homes, { fields: [contractors.homeId], references: [homes.id] }),
}));

export const contractorLinksRelations = relations(contractorLinks, ({ one }) => ({
  contractor: one(contractors, {
    fields: [contractorLinks.contractorId],
    references: [contractors.id],
  }),
  home: one(homes, { fields: [contractorLinks.homeId], references: [homes.id] }),
}));
