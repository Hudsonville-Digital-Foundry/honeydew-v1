import type {
  CareType,
  DocumentCategory,
  HarvestUnit,
  HomeRole,
  IntervalType,
  InviteStatus,
  PlantType,
  Priority,
  Season,
  TaskStatus,
} from "./enums";

// ─── Home ────────────────────────────────────────────────────────────────────

export interface Home {
  id: string;
  name: string;
  address: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface HomeMember {
  homeId: string;
  userId: string;
  role: HomeRole;
  createdAt: Date;
}

// ─── Invites ────────────────────────────────────────────────────────────────

export interface HomeInvite {
  id: string;
  homeId: string;
  invitedByUserId: string;
  email: string;
  token: string;
  role: HomeRole;
  status: InviteStatus;
  expiresAt: Date;
  createdAt: Date;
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
  createdAt: Date;
  updatedAt: Date;
}

// ─── Plants ──────────────────────────────────────────────────────────────────

export interface Plant {
  id: string;
  homeId: string;
  name: string;
  species: string | null;
  type: string;
  location: string | null;
  zone: string | null;
  isEdible: boolean;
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
  entityType: "task" | "maintenance_item" | "contractor" | "plant";
  entityId: string;
  homeId: string;
  createdAt: Date;
}

export interface ContractorLink {
  id: string;
  contractorId: string;
  entityType: "task" | "maintenance_item";
  entityId: string;
  homeId: string;
  createdAt: Date;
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
