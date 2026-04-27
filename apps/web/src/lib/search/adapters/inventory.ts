import type { InventoryItem } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function inventoryToDocs(items: InventoryItem[]): IndexDoc[] {
  return items.map((i) => {
    const keywords = [
      i.manufacturer,
      i.modelNumber,
      i.serialNumber,
      i.location,
      i.color,
      i.category,
    ].filter((v): v is string => Boolean(v));
    return {
      id: `inventory:${i.id}`,
      type: "inventory" as const,
      entityId: i.id,
      title: i.name,
      subtitle: [i.manufacturer, i.modelNumber].filter(Boolean).join(" · ") || undefined,
      body: i.notes ?? undefined,
      href: `/inventory/${i.id}`,
      icon: "inventory_2",
      keywords: keywords.length > 0 ? keywords : undefined,
    };
  });
}
