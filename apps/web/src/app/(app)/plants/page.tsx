"use client";

import type { Plant } from "@honeydew/core";
import { useState } from "react";
import { usePlants } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddPlantSheet } from "./_components/add-plant-sheet";
import { PlantDetailSheet } from "./_components/plant-detail-sheet";
import { PlantRow } from "./_components/plant-row";

// TODO: needs API endpoint — plant <-> task links (the old UI sorted plants
// by whether any linked task was overdue). The new API doesn't expose
// plant_tasks. Re-add when GET /v1/homes/:homeId/plants/:id/tasks exists.

export default function PlantsPage() {
  const { homeId } = useDb();
  const { data: plants = [] } = usePlants(homeId);
  const [selectedPlant, setSelectedPlant] = useState<Plant | null>(null);

  const sorted = [...plants].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Plants</h1>
          <p className="mt-1 text-sm font-light text-muted-foreground">
            {plants.length === 0
              ? "Nothing growing yet"
              : `${plants.length} ${plants.length === 1 ? "plant" : "plants"} in the home`}
          </p>
        </div>
        <AddPlantSheet />
      </div>

      {plants.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-foreground tracking-[-0.02em]">No plants yet.</p>
          <p className="max-w-sm text-sm font-light text-muted-foreground">
            The basil on the sill, the fig by the window — start with whichever one you keep
            forgetting to water.
          </p>
        </div>
      )}

      {sorted.length > 0 && (
        <div className="rounded-2xl bg-card px-5 shadow-sm">
          {sorted.map((plant) => (
            <PlantRow key={plant.id} plant={plant} onClick={() => setSelectedPlant(plant)} />
          ))}
        </div>
      )}

      {selectedPlant && (
        <PlantDetailSheet
          plant={selectedPlant}
          open={!!selectedPlant}
          onOpenChange={(o: boolean) => {
            if (!o) setSelectedPlant(null);
          }}
        />
      )}
    </div>
  );
}
