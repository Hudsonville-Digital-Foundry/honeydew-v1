import type { Room } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function roomsToDocs(items: Room[]): IndexDoc[] {
  return items.map((r) => ({
    id: `room:${r.id}`,
    type: "room" as const,
    entityId: r.id,
    title: r.name,
    subtitle: r.floor ?? undefined,
    href: "/dashboard",
    icon: "meeting_room",
  }));
}
