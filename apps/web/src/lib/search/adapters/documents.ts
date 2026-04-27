import type { Document } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function documentsToDocs(items: Document[]): IndexDoc[] {
  return items.map((d) => {
    const keywords = [d.category, d.mimeType].filter((v): v is string => Boolean(v));
    return {
      id: `document:${d.id}`,
      type: "document" as const,
      entityId: d.id,
      title: d.name,
      subtitle: d.category ?? undefined,
      href: "/documents",
      icon: "description",
      keywords: keywords.length > 0 ? keywords : undefined,
    };
  });
}
