import type { Task } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function tasksToDocs(tasks: Task[]): IndexDoc[] {
  return tasks.map((t) => ({
    id: `task:${t.id}`,
    type: "task" as const,
    entityId: t.id,
    title: t.title,
    subtitle: t.priority ? `${t.priority} priority` : undefined,
    body: t.description ?? undefined,
    href: "/tasks",
    icon: "checklist",
  }));
}
