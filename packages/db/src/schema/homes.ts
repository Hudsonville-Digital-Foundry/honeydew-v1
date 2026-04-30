import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const homes = sqliteTable("homes", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  /**
   * The Better Auth organization that owns this home. The `organization` table
   * is managed by Better Auth's org plugin (not Drizzle), so this is a logical
   * FK only — application code is responsible for setting a valid org ID.
   */
  organizationId: text("organization_id").notNull(),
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
  iconKey: text("icon_key"),
  imageUrl: text("image_url"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});
