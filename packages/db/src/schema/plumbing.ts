import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";
import { rooms } from "./rooms";

// ─── Shutoffs ────────────────────────────────────────────────────────────

/**
 * Water shutoffs the user wants to be able to find in an emergency: the
 * main water shutoff at the meter or basement, branch shutoffs at floors
 * or zones, and per-fixture stops under sinks/toilets. The shutoff itself
 * is just metadata — `location` is the most important field because the
 * point of recording it is "where do I run when something is leaking?"
 */
export const plumbingShutoffs = sqliteTable("plumbing_shutoffs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  shutoffType: text("shutoff_type", {
    enum: ["main", "branch", "fixture", "irrigation", "outdoor", "other"],
  }).notNull(),
  location: text("location"),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

// ─── Fixtures ────────────────────────────────────────────────────────────

/**
 * Faucets, toilets, tubs, showers, hose bibs, etc. Lots per home, simple
 * metadata. Manufacturer + model help when ordering parts (cartridges,
 * flapper valves, etc.).
 */
export const plumbingFixtures = sqliteTable("plumbing_fixtures", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  fixtureType: text("fixture_type", {
    enum: [
      "faucet",
      "toilet",
      "shower",
      "tub",
      "sink",
      "bidet",
      "hose_bib",
      "drinking_fountain",
      "other",
    ],
  }).notNull(),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  manufacturer: text("manufacturer"),
  modelNumber: text("model_number"),
  finish: text("finish"),
  installDate: integer("install_date", { mode: "timestamp" }),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

// ─── Equipment ───────────────────────────────────────────────────────────

/**
 * Long-lived plumbing appliances: water heater, water softener,
 * whole-house filter, well pump, sump pump, expansion tank, recirculation
 * pump. One discriminator field instead of three near-identical tables —
 * the read patterns are the same and the write patterns differ only in
 * UI labels.
 *
 * Service history lives in the existing maintenance system: users add
 * maintenance items linked to the equipment via inventoryItemId on the
 * maintenance side. v1 keeps a freeform `serviceNotes` for one-off
 * notes that don't deserve a recurring schedule.
 */
export const plumbingEquipment = sqliteTable("plumbing_equipment", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  equipmentType: text("equipment_type", {
    enum: [
      "water_heater",
      "tankless_water_heater",
      "water_softener",
      "whole_house_filter",
      "well_pump",
      "sump_pump",
      "expansion_tank",
      "recirculation_pump",
      "pressure_tank",
      "other",
    ],
  }).notNull(),
  location: text("location"),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  manufacturer: text("manufacturer"),
  modelNumber: text("model_number"),
  serialNumber: text("serial_number"),
  installDate: integer("install_date", { mode: "timestamp" }),
  // Optional per-equipment-type detail — capacity (gallons for tank
  // heaters, GPM for tankless), grain capacity for softeners, etc. Free
  // text rather than a column-per-type so the UI stays uniform.
  capacity: text("capacity"),
  serviceNotes: text("service_notes"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

// ─── Relations ───────────────────────────────────────────────────────────

export const plumbingShutoffsRelations = relations(plumbingShutoffs, ({ one }) => ({
  home: one(homes, { fields: [plumbingShutoffs.homeId], references: [homes.id] }),
  room: one(rooms, { fields: [plumbingShutoffs.roomId], references: [rooms.id] }),
}));

export const plumbingFixturesRelations = relations(plumbingFixtures, ({ one }) => ({
  home: one(homes, { fields: [plumbingFixtures.homeId], references: [homes.id] }),
  room: one(rooms, { fields: [plumbingFixtures.roomId], references: [rooms.id] }),
}));

export const plumbingEquipmentRelations = relations(plumbingEquipment, ({ one }) => ({
  home: one(homes, { fields: [plumbingEquipment.homeId], references: [homes.id] }),
  room: one(rooms, { fields: [plumbingEquipment.roomId], references: [rooms.id] }),
}));
