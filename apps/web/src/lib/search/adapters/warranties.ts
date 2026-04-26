import type { Warranty } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function warrantiesToDocs(items: Warranty[]): IndexDoc[] {
  return items.map((w) => ({
    id: `warranty:${w.id}`,
    type: "warranty" as const,
    entityId: w.id,
    title: w.name,
    subtitle: w.provider ?? undefined,
    body: w.notes ?? undefined,
    href: "/inventory",
    icon: "verified",
  }));
}
