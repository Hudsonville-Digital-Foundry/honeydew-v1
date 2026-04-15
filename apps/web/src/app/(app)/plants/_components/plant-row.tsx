"use client";

import type { Plant, PlantTask, Task } from "@honeydew/core";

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
      className="group flex cursor-pointer items-center gap-3 py-4 first:pt-5 last:pb-5"
    >
      {/* Care status indicator */}
      <div className="flex h-5 w-5 shrink-0 items-center justify-center">
        {indicator === "overdue" && (
          <span
            className="h-2.5 w-2.5 rounded-full bg-aether-overdue"
            title="Care task is overdue"
          />
        )}
        {indicator === "soon" && (
          <span
            className="h-2 w-2 rounded-full bg-aether-due-soon"
            title="Care task due soon"
          />
        )}
      </div>

      {/* Plant info */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-normal leading-snug text-aether-text">{plant.name}</span>
          <span className="rounded-full bg-aether-stone-high px-2 py-0.5 text-[10px] font-medium tracking-[0.02em] text-aether-text-muted">
            {TYPE_LABEL[plant.type] ?? plant.type}
          </span>
          {plant.location && (
            <span className="text-xs font-light text-aether-text-muted">{plant.location}</span>
          )}
        </div>
        {plant.species && (
          <p className="mt-1 text-sm font-light italic leading-snug text-aether-text-muted">
            {plant.species}
          </p>
        )}
      </div>
    </div>
  );
}
