// Task status
export const TASK_STATUSES = ["todo", "in_progress", "done", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

// Priority levels
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

// Maintenance interval types
export const INTERVAL_TYPES = ["days", "weeks", "months", "seasonal"] as const;
export type IntervalType = (typeof INTERVAL_TYPES)[number];

// Seasons
export const SEASONS = ["spring", "summer", "fall", "winter"] as const;
export type Season = (typeof SEASONS)[number];

// Plant types
export const PLANT_TYPES = [
  "houseplant",
  "outdoor_ornamental",
  "vegetable",
  "herb",
  "fruit",
  "tree_shrub",
  "lawn",
  "other",
] as const;
export type PlantType = (typeof PLANT_TYPES)[number];

// Plant care types
export const CARE_TYPES = [
  "water",
  "fertilize",
  "prune",
  "repot",
  "mow",
  "aerate",
  "weed",
  "harvest",
  "inspect",
  "other",
] as const;
export type CareType = (typeof CARE_TYPES)[number];

// Harvest units
export const HARVEST_UNITS = ["lbs", "oz", "kg", "g", "count", "bunches", "other"] as const;
export type HarvestUnit = (typeof HARVEST_UNITS)[number];

// Document categories
export const DOCUMENT_CATEGORIES = [
  "warranty",
  "manual",
  "lease",
  "insurance",
  "receipt",
  "inspection",
  "permit",
  "other",
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

// Inventory categories (system/type of thing in the home)
export const INVENTORY_CATEGORIES = [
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
] as const;
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

// Inventory condition
export const INVENTORY_CONDITIONS = ["new", "good", "fair", "poor", "needs_replacement"] as const;
export type InventoryCondition = (typeof INVENTORY_CONDITIONS)[number];

// Home types
export const HOME_TYPES = ["house", "condo", "apartment", "townhouse", "mobile", "other"] as const;
export type HomeType = (typeof HOME_TYPES)[number];

/**
 * Bundled icon options for a home's visual identity. Each maps to a Lucide
 * icon component on the web side. Mutually exclusive with an uploaded photo.
 */
export const HOME_ICON_KEYS = [
  "house",
  "townhouse",
  "apartment",
  "condo",
  "warehouse",
  "lot",
] as const;
export type HomeIconKey = (typeof HOME_ICON_KEYS)[number];
export const DEFAULT_HOME_ICON_KEY: HomeIconKey = "house";

// Heating types
export const HEATING_TYPES = [
  "forced_air",
  "radiant",
  "baseboard",
  "heat_pump",
  "boiler",
  "wood",
  "none",
  "other",
] as const;
export type HeatingType = (typeof HEATING_TYPES)[number];

// Cooling types
export const COOLING_TYPES = [
  "central_ac",
  "window_unit",
  "mini_split",
  "evaporative",
  "none",
  "other",
] as const;
export type CoolingType = (typeof COOLING_TYPES)[number];

// Roof types
export const ROOF_TYPES = [
  "asphalt_shingle",
  "metal",
  "tile",
  "flat",
  "slate",
  "wood_shake",
  "other",
] as const;
export type RoofType = (typeof ROOF_TYPES)[number];

// USDA plant hardiness zone codes (string literals, e.g. "6b")
export const USDA_ZONE_CODES = [
  "1a",
  "1b",
  "2a",
  "2b",
  "3a",
  "3b",
  "4a",
  "4b",
  "5a",
  "5b",
  "6a",
  "6b",
  "7a",
  "7b",
  "8a",
  "8b",
  "9a",
  "9b",
  "10a",
  "10b",
  "11a",
  "11b",
  "12a",
  "12b",
  "13a",
  "13b",
] as const;
export type UsdaZoneCode = (typeof USDA_ZONE_CODES)[number];

// Climate buckets (internal, for seasonal guide filtering)
export const CLIMATE_BUCKETS = ["cold", "temperate", "warm", "hot"] as const;
export type ClimateBucket = (typeof CLIMATE_BUCKETS)[number];

// ─── Electrical ──────────────────────────────────────────────────────────

export const PANEL_TYPES = ["main", "subpanel", "transfer_switch", "other"] as const;
export type PanelType = (typeof PANEL_TYPES)[number];

export const BREAKER_TYPES = [
  "standard",
  "gfci",
  "afci",
  "dual_function",
  "tandem",
  "other",
] as const;
export type BreakerType = (typeof BREAKER_TYPES)[number];

export const BREAKER_POLES = ["single", "double", "triple"] as const;
export type BreakerPoles = (typeof BREAKER_POLES)[number];

export const CABLE_TYPES = [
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
] as const;
export type CableType = (typeof CABLE_TYPES)[number];

export const SPEAKER_MOUNT_TYPES = [
  "ceiling",
  "wall",
  "in_wall",
  "outdoor",
  "free_standing",
  "other",
] as const;
export type SpeakerMountType = (typeof SPEAKER_MOUNT_TYPES)[number];

export const CONTROL_PLATFORMS = [
  "control4",
  "loxone",
  "crestron",
  "savant",
  "elan",
  "home_assistant",
  "homey",
  "other",
] as const;
export type ControlPlatform = (typeof CONTROL_PLATFORMS)[number];

// ─── Plumbing ────────────────────────────────────────────────────────────

export const SHUTOFF_TYPES = [
  "main",
  "branch",
  "fixture",
  "irrigation",
  "outdoor",
  "other",
] as const;
export type ShutoffType = (typeof SHUTOFF_TYPES)[number];

export const FIXTURE_TYPES = [
  "faucet",
  "toilet",
  "shower",
  "tub",
  "sink",
  "bidet",
  "hose_bib",
  "drinking_fountain",
  "other",
] as const;
export type FixtureType = (typeof FIXTURE_TYPES)[number];

export const PLUMBING_EQUIPMENT_TYPES = [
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
] as const;
export type PlumbingEquipmentType = (typeof PLUMBING_EQUIPMENT_TYPES)[number];

export const PROJECT_STATUSES = [
  "reported",
  "planning",
  "in_progress",
  "on_hold",
  "done",
  "cancelled",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_TYPES = ["repair", "renovation", "other"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_PHASE_STATUSES = ["pending", "in_progress", "done"] as const;
export type ProjectPhaseStatus = (typeof PROJECT_PHASE_STATUSES)[number];

export const PROJECT_LINK_ENTITY_TYPES = [
  "task",
  "contractor",
  "document",
  "inventory_item",
] as const;
export type ProjectLinkEntityType = (typeof PROJECT_LINK_ENTITY_TYPES)[number];

// ─── Notifications ───────────────────────────────────────────────────────

export const NOTIFICATION_CATEGORIES = [
  "task_due",
  "maintenance_due",
  "invitation",
  "weekly_digest",
  "member_activity",
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

// SMS lands here when ready — adding it requires a sender + UI label, no
// schema migration.
export const NOTIFICATION_CHANNELS = ["in_app", "push", "email"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

/**
 * Default channel state for a fresh user, per category. Read by the
 * notifications worker when no row exists in notification_preferences.
 */
export const NOTIFICATION_DEFAULTS: Record<
  NotificationCategory,
  Record<NotificationChannel, boolean>
> = {
  task_due: { in_app: true, push: true, email: false },
  maintenance_due: { in_app: true, push: true, email: false },
  invitation: { in_app: true, push: false, email: true },
  weekly_digest: { in_app: true, push: false, email: true },
  member_activity: { in_app: true, push: false, email: false },
};
