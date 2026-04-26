import type { Document } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function documentsToDocs(items: Document[]): IndexDoc[] {
  return items.map((d) => ({
    id: `document:${d.id}`,
    type: "document" as const,
    entityId: d.id,
    title: d.name,
    subtitle: d.category ?? undefined,
    href: "/documents",
    icon: "description",
  }));
}
