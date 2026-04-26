import type { MaintenanceItem } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function maintenanceToDocs(items: MaintenanceItem[]): IndexDoc[] {
  return items.map((m) => {
    const keywords = [m.intervalType as string | null, m.season as string | null].filter(
      (v): v is string => Boolean(v),
    );
    return {
      id: `maintenance:${m.id}`,
      type: "maintenance" as const,
      entityId: m.id,
      title: m.title,
      subtitle: m.intervalType ?? undefined,
      body: m.description ?? undefined,
      href: "/maintenance",
      icon: "build_circle",
      keywords: keywords.length > 0 ? keywords : undefined,
    };
  });
}
