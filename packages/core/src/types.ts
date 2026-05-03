import type {
  BreakerPoles,
  BreakerType,
  CableType,
  CareType,
  ControlPlatform,
  CoolingType,
  DocumentCategory,
  FixtureType,
  HarvestUnit,
  HeatingType,
  HomeType,
  IntervalType,
  InventoryCategory,
  InventoryCondition,
  PanelType,
  PlumbingEquipmentType,
  Priority,
  ProjectLinkEntityType,
  ProjectPhaseStatus,
  ProjectStatus,
  ProjectType,
  RoofType,
  Season,
  ShutoffType,
  SpeakerMountType,
  TaskStatus,
} from "./enums";

// ─── Home ────────────────────────────────────────────────────────────────────

export interface Home {
  id: string;
  organizationId: string;
  name: string;
  address: string | null;
  homeType: HomeType | null;
  yearBuilt: number | null;
  squareFootage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  lotSize: number | null;
  heatingType: HeatingType | null;
  coolingType: CoolingType | null;
  roofType: RoofType | null;
  climateZone: string | null;
  iconKey: string | null;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── User settings ──────────────────────────────────────────────────────────

export interface UserSettings {
  userId: string;
  defaultHomeId: string | null;
}

// ─── Inventory ──────────────────────────────────────────────────────────────

export interface InventoryItem {
  id: string;
  homeId: string;
  name: string;
  category: InventoryCategory | null;
  location: string | null;
  roomId: string | null;
  manufacturer: string | null;
  modelNumber: string | null;
  serialNumber: string | null;
  installDate: Date | null;
  purchasePrice: number | null;
  condition: InventoryCondition | null;
  color: string | null;
  dimensions: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Rooms ──────────────────────────────────────────────────────────────────

export interface Room {
  id: string;
  homeId: string;
  name: string;
  floor: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Warranties ─────────────────────────────────────────────────────────────

export interface Warranty {
  id: string;
  inventoryItemId: string;
  homeId: string;
  name: string;
  provider: string | null;
  expiresAt: Date;
  documentId: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Documents ───────────────────────────────────────────────────────────────

export interface Document {
  id: string;
  homeId: string;
  uploadedById: string;
  name: string;
  size: number;
  mimeType: string;
  storageKey: string;
  category: DocumentCategory | null;
  createdAt: Date;
}

// ─── Tasks ───────────────────────────────────────────────────────────────────

export interface Task {
  id: string;
  homeId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: Date | null;
  assignedTo: string | null;
  completedAt: Date | null;
  completedById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Maintenance ─────────────────────────────────────────────────────────────

export interface MaintenanceItem {
  id: string;
  homeId: string;
  title: string;
  description: string | null;
  intervalType: IntervalType;
  intervalValue: number;
  season: Season | null;
  lastCompletedAt: Date | null;
  nextDueAt: Date | null;
  inventoryItemId: string | null;
  category: string | null;
  assignedTo: string | null;
  contractorId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MaintenanceCompletion {
  id: string;
  itemId: string;
  homeId: string;
  completedById: string;
  completedAt: Date;
  cost: number | null;
  contractorId: string | null;
  notes: string | null;
  /**
   * Set to `true` for guest viewers — `cost` is forced to `null` regardless
   * of the underlying value. Lets the UI distinguish "no cost recorded"
   * from "redacted because you're a guest" (DVFLW-325).
   */
  redactedFinancials?: boolean;
}

// ─── Plants ──────────────────────────────────────────────────────────────────

export interface Plant {
  id: string;
  homeId: string;
  name: string;
  species: string | null;
  type: string;
  location: string | null;
  roomId: string | null;
  zone: string | null;
  isEdible: boolean;
  isFixture: boolean;
  notes: string | null;
  plantedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlantCareSchedule {
  id: string;
  plantId: string;
  careType: CareType;
  intervalType: IntervalType;
  intervalValue: number;
  season: Season | null;
  assignedTo: string | null;
  lastCompletedAt: Date | null;
  nextDueAt: Date | null;
  createdAt: Date;
}

export interface Harvest {
  id: string;
  plantId: string;
  harvestedById: string;
  harvestedAt: Date;
  quantity: number | null;
  unit: HarvestUnit | null;
  notes: string | null;
}

export interface PlantTask {
  id: string;
  plantId: string;
  taskId: string;
  homeId: string;
  createdAt: Date;
}

// ─── Contractors ─────────────────────────────────────────────────────────────

export interface Contractor {
  id: string;
  homeId: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  specialty: string | null;
  notes: string | null;
  lastServiceDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentLink {
  id: string;
  documentId: string;
  entityType:
    | "task"
    | "maintenance_item"
    | "contractor"
    | "plant"
    | "inventory_item"
    | "electrical_panel"
    | "electrical_circuit"
    | "lv_cabinet"
    | "lv_run"
    | "av_zone"
    | "av_speaker"
    | "control_system";
  entityId: string;
  homeId: string;
  createdAt: Date;
}

export interface ContractorLink {
  id: string;
  contractorId: string;
  entityType:
    | "task"
    | "maintenance_item"
    | "inventory_item"
    | "electrical_panel"
    | "lv_cabinet"
    | "av_zone"
    | "control_system";
  entityId: string;
  homeId: string;
  createdAt: Date;
}

// ─── Report Links ───────────────────────────────────────────────────────────

export interface HomeReportLink {
  id: string;
  homeId: string;
  createdByUserId: string;
  token: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

// ─── Electrical ──────────────────────────────────────────────────────────

export interface ElectricalPanel {
  id: string;
  homeId: string;
  name: string;
  roomId: string | null;
  location: string | null;
  panelType: PanelType | null;
  serviceSize: number | null;
  slotCount: number | null;
  manufacturer: string | null;
  modelNumber: string | null;
  installDate: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ElectricalCircuit {
  id: string;
  panelId: string;
  homeId: string;
  slotNumber: string | null;
  label: string;
  breakerSize: number | null;
  breakerType: BreakerType | null;
  poles: BreakerPoles | null;
  notes: string | null;
  /** Room IDs this circuit serves. A single circuit can feed multiple rooms. */
  roomIds: string[];
  sortOrder: number;
  createdAt: Date;
}

export interface LvCabinet {
  id: string;
  homeId: string;
  name: string;
  roomId: string | null;
  location: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LvRun {
  id: string;
  cabinetId: string;
  homeId: string;
  cableType: CableType;
  label: string;
  destination: string | null;
  roomId: string | null;
  notes: string | null;
  sortOrder: number;
  createdAt: Date;
}

export interface AvZone {
  id: string;
  homeId: string;
  name: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AvSpeaker {
  id: string;
  zoneId: string;
  homeId: string;
  label: string;
  mountType: SpeakerMountType | null;
  roomId: string | null;
  manufacturer: string | null;
  modelNumber: string | null;
  notes: string | null;
  sortOrder: number;
  createdAt: Date;
}

export interface ControlSystem {
  id: string;
  homeId: string;
  platform: ControlPlatform;
  hubLocation: string | null;
  hubModel: string | null;
  contractorId: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ControlKeypadButton {
  button: string;
  action: string;
}

export interface ControlKeypad {
  id: string;
  controlSystemId: string;
  homeId: string;
  name: string;
  roomId: string | null;
  location: string | null;
  manufacturer: string | null;
  modelNumber: string | null;
  /** Parsed from the JSON `buttons` column. Empty array if unset. */
  buttons: ControlKeypadButton[];
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Projects ────────────────────────────────────────────────────────────────

export interface Project {
  id: string;
  homeId: string;
  type: ProjectType;
  name: string;
  description: string | null;
  status: ProjectStatus;
  startDate: Date | null;
  targetDate: Date | null;
  completedAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectPhase {
  id: string;
  projectId: string;
  name: string;
  position: number;
  status: ProjectPhaseStatus;
  budgetCents: number | null;
  spentOverrideCents: number | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectExpense {
  id: string;
  projectId: string;
  phaseId: string | null;
  amountCents: number;
  occurredAt: Date;
  description: string;
  contractorId: string | null;
  documentId: string | null;
  createdAt: Date;
}

export interface ProjectLink {
  id: string;
  projectId: string;
  phaseId: string | null;
  entityType: ProjectLinkEntityType;
  entityId: string;
  createdAt: Date;
}

/** Lightweight summary for the list page. */
export interface ProjectSummary {
  project: Project;
  phaseCount: number;
  currentPhase: { id: string; name: string } | null;
  budgetCents: number;
  spentCents: number;
  linkCounts: { task: number; contractor: number; document: number; inventory_item: number };
  /**
   * Set to `true` for guest viewers — `budgetCents` and `spentCents` are
   * forced to `0` regardless of the actual values. Lets the UI render
   * "Hidden — owner only" instead of a misleading $0 (DVFLW-325).
   */
  redactedFinancials?: boolean;
}

/** Full denormalized shape for the detail page. */
export interface ProjectFull {
  project: Project;
  phases: Array<ProjectPhase & { spentCents: number }>;
  expenses: ProjectExpense[];
  links: ProjectLink[];
  /**
   * Set to `true` for guest viewers — every dollar field on this response
   * has been zeroed/nulled or the array emptied. Lets the UI render a
   * "Hidden" state for budgets and expenses (DVFLW-325).
   */
  redactedFinancials?: boolean;
}

// ─── Sync ────────────────────────────────────────────────────────────────────

export interface SyncMutation {
  id: string;
  table: string;
  type: "insert" | "update" | "delete";
  rowId: string;
  data: Record<string, unknown> | null;
  timestamp: number;
  clientId: string;
}

export interface SyncPullResponse {
  mutations: SyncMutation[];
  lastSyncTimestamp: number;
}

export interface SyncPushRequest {
  mutations: SyncMutation[];
  clientId: string;
}

// ─── Plumbing ────────────────────────────────────────────────────────────────

export interface PlumbingShutoff {
  id: string;
  homeId: string;
  name: string;
  shutoffType: ShutoffType;
  location: string | null;
  roomId: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlumbingFixture {
  id: string;
  homeId: string;
  name: string;
  fixtureType: FixtureType;
  roomId: string | null;
  manufacturer: string | null;
  modelNumber: string | null;
  finish: string | null;
  installDate: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlumbingEquipment {
  id: string;
  homeId: string;
  name: string;
  equipmentType: PlumbingEquipmentType;
  location: string | null;
  roomId: string | null;
  manufacturer: string | null;
  modelNumber: string | null;
  serialNumber: string | null;
  installDate: Date | null;
  capacity: string | null;
  serviceNotes: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}
