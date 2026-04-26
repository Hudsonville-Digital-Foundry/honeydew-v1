import type { MaintenanceItem } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function maintenanceToDocs(items: MaintenanceItem[]): IndexDoc[] {
  return items.map((m) => ({
    id: `maintenance:${m.id}`,
    type: "maintenance" as const,
    entityId: m.id,
    title: m.title,
    subtitle: m.intervalType ?? undefined,
    body: m.description ?? undefined,
    href: "/maintenance",
    icon: "build_circle",
  }));
}
