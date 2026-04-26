import type { Plant } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function plantsToDocs(items: Plant[]): IndexDoc[] {
  return items.map((p) => ({
    id: `plant:${p.id}`,
    type: "plant" as const,
    entityId: p.id,
    title: p.name,
    subtitle: p.species ?? undefined,
    body: p.notes ?? undefined,
    href: "/plants",
    icon: "potted_plant",
  }));
}
