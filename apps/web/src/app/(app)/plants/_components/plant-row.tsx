"use client";

import type { Plant } from "@honeydew/core";
import { usePlantTasks } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { ZoneCompatibilityBadge } from "./zone-compatibility";

type Props = {
  plant: Plant;
  onClick: () => void;
};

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
  const { homeId, climateZone } = useHomeContext();
  const { data: plantTasks = [] } = usePlantTasks(homeId, plant.id);
  const hasOverdue = plantTasks.some(
    (t) =>
      t.dueDate &&
      t.status !== "done" &&
      t.status !== "cancelled" &&
      new Date(t.dueDate).getTime() < Date.now(),
  );

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent py-4 text-left first:pt-5 last:pb-5"
    >
      <div className="flex h-5 w-5 shrink-0 items-center justify-center">
        {hasOverdue && <span className="h-2 w-2 rounded-full bg-destructive" />}
      </div>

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
          <ZoneCompatibilityBadge species={plant.species} climateZone={climateZone} />
        </div>
        {plant.species && (
          <p className="mt-1 text-sm font-light italic leading-snug text-muted-foreground">
            {plant.species}
          </p>
        )}
      </div>
    </button>
  );
}
