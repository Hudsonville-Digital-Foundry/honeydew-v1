import { relations } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const homes = sqliteTable("homes", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  address: text("address"),
  homeType: text("home_type", {
    enum: ["house", "condo", "apartment", "townhouse", "mobile", "other"],
  }),
  yearBuilt: integer("year_built"),
  squareFootage: integer("square_footage"),
  bedrooms: integer("bedrooms"),
  bathrooms: real("bathrooms"),
  lotSize: real("lot_size"),
  heatingType: text("heating_type", {
    enum: ["forced_air", "radiant", "baseboard", "heat_pump", "boiler", "wood", "none", "other"],
  }),
  coolingType: text("cooling_type", {
    enum: ["central_ac", "window_unit", "mini_split", "evaporative", "none", "other"],
  }),
  roofType: text("roof_type", {
    enum: ["asphalt_shingle", "metal", "tile", "flat", "slate", "wood_shake", "other"],
  }),
  climateZone: text("climate_zone"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const homeMembers = sqliteTable("home_members", {
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  role: text("role", { enum: ["owner", "member", "guest"] })
    .notNull()
    .default("member"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const homesRelations = relations(homes, ({ many }) => ({
  members: many(homeMembers),
}));

export const homeMembersRelations = relations(homeMembers, ({ one }) => ({
  home: one(homes, { fields: [homeMembers.homeId], references: [homes.id] }),
}));
