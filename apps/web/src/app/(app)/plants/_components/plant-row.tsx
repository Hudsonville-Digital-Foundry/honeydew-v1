"use client";

import type { Plant } from "@honeydew/core";

type Props = {
  plant: Plant;
  onClick: () => void;
};

// TODO: needs API endpoint — care-task overdue indicator dot. The old row
// received linked plant_tasks + tasks and showed an overdue/due-soon dot.
// Re-add once GET /v1/homes/:homeId/plants/:id/tasks (or a derived indicator)
// is exposed.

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

export function PlantRow({ plant, onClick }: Props) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick()}
      className="group flex cursor-pointer items-center gap-3 py-4 first:pt-5 last:pb-5"
    >
      {/* Placeholder space where the care-status indicator used to live */}
      <div className="flex h-5 w-5 shrink-0 items-center justify-center" />

      {/* Plant info */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-normal leading-snug text-foreground">{plant.name}</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium tracking-[0.02em] text-muted-foreground">
            {TYPE_LABEL[plant.type] ?? plant.type}
          </span>
          {plant.location && (
            <span className="text-xs font-light text-muted-foreground">{plant.location}</span>
          )}
        </div>
        {plant.species && (
          <p className="mt-1 text-sm font-light italic leading-snug text-muted-foreground">
            {plant.species}
          </p>
        )}
      </div>
    </div>
  );
}
