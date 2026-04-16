import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";
import { rooms } from "./rooms";

export const inventoryItems = sqliteTable("inventory_items", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category", {
    enum: [
      "hvac",
      "plumbing",
      "electrical",
      "roofing",
      "appliance",
      "fixture",
      "structural",
      "exterior",
      "safety",
      "other",
    ],
  }),
  location: text("location"),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  manufacturer: text("manufacturer"),
  modelNumber: text("model_number"),
  serialNumber: text("serial_number"),
  installDate: integer("install_date", { mode: "timestamp" }),
  purchasePrice: integer("purchase_price"),
  warrantyExpiresAt: integer("warranty_expires_at", { mode: "timestamp" }),
  condition: text("condition", {
    enum: ["new", "good", "fair", "poor", "needs_replacement"],
  }),
  color: text("color"),
  dimensions: text("dimensions"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const inventoryItemsRelations = relations(inventoryItems, ({ one }) => ({
  home: one(homes, { fields: [inventoryItems.homeId], references: [homes.id] }),
}));
