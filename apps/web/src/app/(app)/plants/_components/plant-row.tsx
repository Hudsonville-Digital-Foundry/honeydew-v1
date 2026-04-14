"use client";

import type { Plant, PlantTask, Task } from "@honeydew/core";
import { cn } from "@honeydew/ui";

type Props = {
  plant: Plant;
  plantTasks: PlantTask[];
  tasks: Task[];
  onClick: () => void;
};

function getTaskIndicator(
  plantTasks: PlantTask[],
  tasks: Task[],
): "overdue" | "soon" | null {
  const now = new Date();
  const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const linkedTaskIds = new Set(plantTasks.map((pt) => pt.taskId));
  const linked = tasks.filter(
    (t) =>
      linkedTaskIds.has(t.id) &&
      t.status !== "done" &&
      t.status !== "cancelled",
  );

  const hasOverdue = linked.some((t) => t.dueDate && t.dueDate < now);
  if (hasOverdue) return "overdue";

  const hasSoon = linked.some((t) => t.dueDate && t.dueDate <= sevenDays);
  if (hasSoon) return "soon";

  return null;
}

const TYPE_LABEL: Record<string, string> = {
  houseplant: "Houseplant",
  outdoor_ornamental: "Ornamental",
  vegetable: "Vegetable",
  herb: "Herb",
  fruit: "Fruit",
  tree_shrub: "Tree/Shrub",
  lawn: "Lawn",
  other: "Other",
};

export function PlantRow({ plant, plantTasks, tasks, onClick }: Props) {
  const indicator = getTaskIndicator(plantTasks, tasks);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick()}
      className="group flex cursor-pointer items-center gap-3 py-3"
    >
      {/* Task status indicator */}
      <div className="flex h-5 w-5 shrink-0 items-center justify-center">
        {indicator === "overdue" && (
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" title="Overdue care task" />
        )}
        {indicator === "soon" && (
          <span className="h-2.5 w-2.5 rounded-full bg-orange-400" title="Care task due soon" />
        )}
      </div>

      {/* Plant info */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-medium leading-snug">{plant.name}</span>
          <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-xs">
            {TYPE_LABEL[plant.type] ?? plant.type}
          </span>
          {plant.location && (
            <span className="text-muted-foreground text-xs">{plant.location}</span>
          )}
        </div>
        {plant.species && (
          <p className="text-muted-foreground mt-0.5 text-sm italic leading-snug">
            {plant.species}
          </p>
        )}
      </div>
    </div>
  );
}
