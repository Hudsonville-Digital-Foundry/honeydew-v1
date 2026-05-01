import { relations } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { contractors } from "./contractors";
import { homes } from "./homes";
import { rooms } from "./rooms";

// ─── Panels + circuits ───────────────────────────────────────────────────

export const electricalPanels = sqliteTable("electrical_panels", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  location: text("location"),
  panelType: text("panel_type", {
    enum: ["main", "subpanel", "transfer_switch", "other"],
  }),
  serviceSize: integer("service_size"),
  // Explicit slot count for the panel layout (typically 12, 20, 24, 30, 40, 42).
  // Null means "infer from circuits" — preserved for orgs that didn't fill it
  // in. The UI prefers the explicit value when set.
  slotCount: integer("slot_count"),
  manufacturer: text("manufacturer"),
  modelNumber: text("model_number"),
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

export const electricalCircuits = sqliteTable("electrical_circuits", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  panelId: text("panel_id")
    .notNull()
    .references(() => electricalPanels.id, { onDelete: "cascade" }),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  slotNumber: text("slot_number"),
  label: text("label").notNull(),
  breakerSize: integer("breaker_size"),
  breakerType: text("breaker_type", {
    enum: ["standard", "gfci", "afci", "dual_function", "tandem", "other"],
  }),
  poles: text("poles", { enum: ["single", "double", "triple"] }),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/**
 * Junction table — each circuit can serve any number of rooms (kitchen +
 * dining is a common single-circuit split, for example). Composite PK
 * dedupes naturally; both columns get an index for the two query directions
 * we use ("rooms for this circuit" and "circuits for this room").
 */
export const electricalCircuitRooms = sqliteTable(
  "electrical_circuit_rooms",
  {
    circuitId: text("circuit_id")
      .notNull()
      .references(() => electricalCircuits.id, { onDelete: "cascade" }),
    roomId: text("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.circuitId, table.roomId] }),
    index("electrical_circuit_rooms_room_idx").on(table.roomId),
  ],
);

// ─── LV cabinets + runs ──────────────────────────────────────────────────

export const lvCabinets = sqliteTable("lv_cabinets", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  location: text("location"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const lvRuns = sqliteTable("lv_runs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  cabinetId: text("cabinet_id")
    .notNull()
    .references(() => lvCabinets.id, { onDelete: "cascade" }),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  cableType: text("cable_type", {
    enum: [
      "cat5e",
      "cat6",
      "cat6a",
      "cat7",
      "rg6",
      "rg11",
      "fiber_multimode",
      "fiber_singlemode",
      "speaker_wire",
      "hdmi",
      "other",
    ],
  }).notNull(),
  label: text("label").notNull(),
  destination: text("destination"),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ─── AV zones + speakers ─────────────────────────────────────────────────

export const avZones = sqliteTable("av_zones", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const avSpeakers = sqliteTable("av_speakers", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  zoneId: text("zone_id")
    .notNull()
    .references(() => avZones.id, { onDelete: "cascade" }),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  mountType: text("mount_type", {
    enum: ["ceiling", "wall", "in_wall", "outdoor", "free_standing", "other"],
  }),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  manufacturer: text("manufacturer"),
  modelNumber: text("model_number"),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ─── Control systems ─────────────────────────────────────────────────────

export const controlSystems = sqliteTable("control_systems", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  platform: text("platform", {
    enum: ["control4", "loxone", "crestron", "savant", "elan", "home_assistant", "homey", "other"],
  }).notNull(),
  hubLocation: text("hub_location"),
  hubModel: text("hub_model"),
  contractorId: text("contractor_id").references(() => contractors.id, {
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

// ─── Control keypads ─────────────────────────────────────────────────────

/**
 * Wall-mounted keypads that talk to a control system (Lutron, Control4,
 * Loxone, etc.). Each keypad belongs to one control system and has a
 * freeform set of button assignments stored as JSON — the actual button
 * count varies wildly by manufacturer (1, 2, 4, 6, 8, 10), so a fixed
 * column shape would be wrong.
 */
export const controlKeypads = sqliteTable("control_keypads", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  controlSystemId: text("control_system_id")
    .notNull()
    .references(() => controlSystems.id, { onDelete: "cascade" }),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
  location: text("location"),
  manufacturer: text("manufacturer"),
  modelNumber: text("model_number"),
  /** JSON: Array<{ button: string; action: string }>. Validated at the API edge. */
  buttons: text("buttons"),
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

export const electricalPanelsRelations = relations(electricalPanels, ({ one, many }) => ({
  home: one(homes, { fields: [electricalPanels.homeId], references: [homes.id] }),
  room: one(rooms, { fields: [electricalPanels.roomId], references: [rooms.id] }),
  circuits: many(electricalCircuits),
}));

export const electricalCircuitsRelations = relations(electricalCircuits, ({ one, many }) => ({
  panel: one(electricalPanels, {
    fields: [electricalCircuits.panelId],
    references: [electricalPanels.id],
  }),
  home: one(homes, { fields: [electricalCircuits.homeId], references: [homes.id] }),
  rooms: many(electricalCircuitRooms),
}));

export const electricalCircuitRoomsRelations = relations(electricalCircuitRooms, ({ one }) => ({
  circuit: one(electricalCircuits, {
    fields: [electricalCircuitRooms.circuitId],
    references: [electricalCircuits.id],
  }),
  room: one(rooms, {
    fields: [electricalCircuitRooms.roomId],
    references: [rooms.id],
  }),
}));

export const lvCabinetsRelations = relations(lvCabinets, ({ one, many }) => ({
  home: one(homes, { fields: [lvCabinets.homeId], references: [homes.id] }),
  room: one(rooms, { fields: [lvCabinets.roomId], references: [rooms.id] }),
  runs: many(lvRuns),
}));

export const lvRunsRelations = relations(lvRuns, ({ one }) => ({
  cabinet: one(lvCabinets, { fields: [lvRuns.cabinetId], references: [lvCabinets.id] }),
  home: one(homes, { fields: [lvRuns.homeId], references: [homes.id] }),
  room: one(rooms, { fields: [lvRuns.roomId], references: [rooms.id] }),
}));

export const avZonesRelations = relations(avZones, ({ one, many }) => ({
  home: one(homes, { fields: [avZones.homeId], references: [homes.id] }),
  speakers: many(avSpeakers),
}));

export const avSpeakersRelations = relations(avSpeakers, ({ one }) => ({
  zone: one(avZones, { fields: [avSpeakers.zoneId], references: [avZones.id] }),
  home: one(homes, { fields: [avSpeakers.homeId], references: [homes.id] }),
  room: one(rooms, { fields: [avSpeakers.roomId], references: [rooms.id] }),
}));

export const controlSystemsRelations = relations(controlSystems, ({ one, many }) => ({
  home: one(homes, { fields: [controlSystems.homeId], references: [homes.id] }),
  contractor: one(contractors, {
    fields: [controlSystems.contractorId],
    references: [contractors.id],
  }),
  keypads: many(controlKeypads),
}));

export const controlKeypadsRelations = relations(controlKeypads, ({ one }) => ({
  controlSystem: one(controlSystems, {
    fields: [controlKeypads.controlSystemId],
    references: [controlSystems.id],
  }),
  home: one(homes, { fields: [controlKeypads.homeId], references: [homes.id] }),
  room: one(rooms, { fields: [controlKeypads.roomId], references: [rooms.id] }),
}));
