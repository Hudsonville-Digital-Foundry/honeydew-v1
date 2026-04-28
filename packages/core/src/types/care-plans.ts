export type { IntervalType, Season } from "../enums";

import type { IntervalType, Season } from "../enums";

export interface CarePlan {
  id: string;
  name: string;
  description: string | null;
  category: string;
  applicableZonesMin: number | null;
  applicableZonesMax: number | null;
  isPreset: boolean;
  presetSlug: string | null;
  homeId: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CarePlanStep {
  id: string;
  planId: string;
  order: number;
  title: string;
  description: string | null;
  intervalType: IntervalType;
  intervalValue: number;
  season: Season | null;
  estimatedMinutes: number | null;
  notes: string | null;
  needsPlant: boolean;
  category: string | null;
  createdAt: string;
}

export interface CarePlanStepMaterial {
  id: string;
  stepId: string;
  name: string;
  brand: string | null;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  purchaseLink: string | null;
  inventoryItemId: string | null;
}

export interface HomeCarePlanInstallation {
  id: string;
  homeId: string;
  planId: string | null;
  presetSlug: string | null;
  installedAt: string;
  installedById: string;
  defaultPlantId: string | null;
  defaultContractorId: string | null;
  notes: string | null;
}

export interface MaintenanceItemPlant {
  id: string;
  itemId: string;
  plantId: string;
  homeId: string;
  createdAt: string;
}
