import type { Contractor } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function contractorsToDocs(items: Contractor[]): IndexDoc[] {
  return items.map((c) => {
    const keywords = [c.company, c.specialty, c.email, c.phone].filter(
      (v): v is string => Boolean(v),
    );
    return {
      id: `contractor:${c.id}`,
      type: "contractor" as const,
      entityId: c.id,
      title: c.name,
      subtitle: c.specialty ?? c.company ?? undefined,
      body: c.notes ?? undefined,
      href: "/contractors",
      icon: "handyman",
      keywords: keywords.length > 0 ? keywords : undefined,
    };
  });
}
