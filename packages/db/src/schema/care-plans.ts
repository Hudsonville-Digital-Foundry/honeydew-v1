import { relations } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { contractors } from "./contractors";
import { homes } from "./homes";
import { inventoryItems } from "./inventory";
import { maintenanceItems } from "./maintenance";
import { plants } from "./plants";

export const carePlans = sqliteTable("care_plans", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  applicableZonesMin: integer("applicable_zones_min"),
  applicableZonesMax: integer("applicable_zones_max"),
  isPreset: integer("is_preset", { mode: "boolean" }).notNull().default(false),
  presetSlug: text("preset_slug").unique(),
  homeId: text("home_id").references(() => homes.id, { onDelete: "cascade" }),
  createdById: text("created_by_id"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const carePlanSteps = sqliteTable("care_plan_steps", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  planId: text("plan_id")
    .notNull()
    .references(() => carePlans.id, { onDelete: "cascade" }),
  order: integer("order").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  intervalType: text("interval_type", { enum: ["days", "weeks", "months", "seasonal"] }).notNull(),
  intervalValue: integer("interval_value").notNull(),
  season: text("season", { enum: ["spring", "summer", "fall", "winter"] }),
  estimatedMinutes: integer("estimated_minutes"),
  notes: text("notes"),
  needsPlant: integer("needs_plant", { mode: "boolean" }).notNull().default(false),
  category: text("category"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const carePlanStepMaterials = sqliteTable("care_plan_step_materials", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  stepId: text("step_id")
    .notNull()
    .references(() => carePlanSteps.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  brand: text("brand"),
  quantity: real("quantity"),
  unit: text("unit"),
  notes: text("notes"),
  purchaseLink: text("purchase_link"),
  inventoryItemId: text("inventory_item_id").references(() => inventoryItems.id, {
    onDelete: "set null",
  }),
});

export const homeCarePlanInstallations = sqliteTable("home_care_plan_installations", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  planId: text("plan_id").references(() => carePlans.id, { onDelete: "set null" }),
  presetSlug: text("preset_slug"),
  installedAt: integer("installed_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  installedById: text("installed_by_id").notNull(),
  defaultPlantId: text("default_plant_id").references(() => plants.id, { onDelete: "set null" }),
  defaultContractorId: text("default_contractor_id").references(() => contractors.id, {
    onDelete: "set null",
  }),
  notes: text("notes"),
});

export const maintenanceItemPlants = sqliteTable(
  "maintenance_item_plants",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    itemId: text("item_id")
      .notNull()
      .references(() => maintenanceItems.id, { onDelete: "cascade" }),
    plantId: text("plant_id")
      .notNull()
      .references(() => plants.id, { onDelete: "cascade" }),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex("maintenance_item_plants_uidx").on(table.itemId, table.plantId)],
);

export const carePlansRelations = relations(carePlans, ({ one, many }) => ({
  home: one(homes, { fields: [carePlans.homeId], references: [homes.id] }),
  steps: many(carePlanSteps),
  installations: many(homeCarePlanInstallations),
}));

export const carePlanStepsRelations = relations(carePlanSteps, ({ one, many }) => ({
  plan: one(carePlans, { fields: [carePlanSteps.planId], references: [carePlans.id] }),
  materials: many(carePlanStepMaterials),
}));

export const carePlanStepMaterialsRelations = relations(carePlanStepMaterials, ({ one }) => ({
  step: one(carePlanSteps, {
    fields: [carePlanStepMaterials.stepId],
    references: [carePlanSteps.id],
  }),
  inventoryItem: one(inventoryItems, {
    fields: [carePlanStepMaterials.inventoryItemId],
    references: [inventoryItems.id],
  }),
}));

export const homeCarePlanInstallationsRelations = relations(
  homeCarePlanInstallations,
  ({ one, many }) => ({
    home: one(homes, {
      fields: [homeCarePlanInstallations.homeId],
      references: [homes.id],
    }),
    plan: one(carePlans, {
      fields: [homeCarePlanInstallations.planId],
      references: [carePlans.id],
    }),
    defaultPlant: one(plants, {
      fields: [homeCarePlanInstallations.defaultPlantId],
      references: [plants.id],
    }),
    defaultContractor: one(contractors, {
      fields: [homeCarePlanInstallations.defaultContractorId],
      references: [contractors.id],
    }),
    items: many(maintenanceItems),
  }),
);

export const maintenanceItemPlantsRelations = relations(maintenanceItemPlants, ({ one }) => ({
  item: one(maintenanceItems, {
    fields: [maintenanceItemPlants.itemId],
    references: [maintenanceItems.id],
  }),
  plant: one(plants, {
    fields: [maintenanceItemPlants.plantId],
    references: [plants.id],
  }),
  home: one(homes, {
    fields: [maintenanceItemPlants.homeId],
    references: [homes.id],
  }),
}));
