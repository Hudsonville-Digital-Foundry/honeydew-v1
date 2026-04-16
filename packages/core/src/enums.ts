// Home member roles
export const HOME_ROLES = ["owner", "member", "guest"] as const;
export type HomeRole = (typeof HOME_ROLES)[number];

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

// Invite statuses
export const INVITE_STATUSES = ["pending", "accepted", "expired", "revoked"] as const;
export type InviteStatus = (typeof INVITE_STATUSES)[number];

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
export const INVENTORY_CONDITIONS = [
  "new",
  "good",
  "fair",
  "poor",
  "needs_replacement",
] as const;
export type InventoryCondition = (typeof INVENTORY_CONDITIONS)[number];
