import type { Plant } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function plantsToDocs(items: Plant[]): IndexDoc[] {
  return items.map((p) => {
    const keywords = [p.species, p.location, p.zone, p.type].filter(
      (v): v is string => Boolean(v),
    );
    return {
      id: `plant:${p.id}`,
      type: "plant" as const,
      entityId: p.id,
      title: p.name,
      subtitle: p.species ?? undefined,
      body: p.notes ?? undefined,
      href: "/plants",
      icon: "potted_plant",
      keywords: keywords.length > 0 ? keywords : undefined,
    };
  });
}
