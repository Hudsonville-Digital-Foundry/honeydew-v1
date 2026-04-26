import type { Warranty } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function warrantiesToDocs(items: Warranty[]): IndexDoc[] {
  return items.map((w) => {
    const keywords = [w.provider].filter((v): v is string => Boolean(v));
    return {
      id: `warranty:${w.id}`,
      type: "warranty" as const,
      entityId: w.id,
      title: w.name,
      subtitle: w.provider ?? undefined,
      body: w.notes ?? undefined,
      href: "/inventory",
      icon: "verified",
      keywords: keywords.length > 0 ? keywords : undefined,
    };
  });
}
