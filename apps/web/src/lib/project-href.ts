import type { ProjectType } from "@honeydew/core";

export function projectHref(p: { id: string; type: ProjectType }): string {
  return p.type === "repair" ? `/repairs/${p.id}` : `/projects/${p.id}`;
}
