export type SearchableType =
  | "task"
  | "inventory"
  | "contractor"
  | "document"
  | "maintenance"
  | "plant"
  | "room"
  | "warranty";

export type IndexDoc = {
  id: string;
  type: SearchableType;
  entityId: string;
  title: string;
  subtitle?: string;
  body?: string;
  href: string;
  icon: string;
  keywords?: string[];
};

export type SearchResult = IndexDoc & { score: number };

export const SEARCHABLE_TYPES: readonly SearchableType[] = [
  "task",
  "inventory",
  "contractor",
  "document",
  "maintenance",
  "plant",
  "room",
  "warranty",
] as const;

export const TYPE_LABEL: Record<SearchableType, string> = {
  task: "Tasks",
  inventory: "Inventory",
  contractor: "Contractors",
  document: "Documents",
  maintenance: "Maintenance",
  plant: "Plants",
  room: "Rooms",
  warranty: "Warranties",
};

export const TYPE_ICON: Record<SearchableType, string> = {
  task: "checklist",
  inventory: "inventory_2",
  contractor: "handyman",
  document: "description",
  maintenance: "build_circle",
  plant: "potted_plant",
  room: "meeting_room",
  warranty: "verified",
};
