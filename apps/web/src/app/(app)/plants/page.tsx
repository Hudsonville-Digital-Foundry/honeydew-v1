"use client";

import type { Plant } from "@honeydew/core";
import { EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import { useState } from "react";
import { usePlants, usePlantsOverdueSummary } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddPlantSheet } from "./_components/add-plant-sheet";
import { PlantDetailSheet } from "./_components/plant-detail-sheet";
import { PlantRow } from "./_components/plant-row";

export default function PlantsPage() {
  const { homeId } = useDb();
  const { data: plants = [], isLoading } = usePlants(homeId);
  const { data: overdueSummary = [] } = usePlantsOverdueSummary(homeId);
  const [selectedPlant, setSelectedPlant] = useState<Plant | null>(null);

  const overdueIds = new Set(overdueSummary.map((o) => o.plantId));
  const sorted = [...plants].sort((a, b) => {
    const aOverdue = overdueIds.has(a.id);
    const bOverdue = overdueIds.has(b.id);
    if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <div>
      <PageHeader
        title="Plants"
        description={
          plants.length === 0
            ? "Nothing growing yet"
            : `${plants.length} ${plants.length === 1 ? "plant" : "plants"} in the home`
        }
        actions={<AddPlantSheet />}
      />

      {isLoading && <RowListSkeleton />}

      {!isLoading && plants.length === 0 && (
        <EmptyState
          title="No plants yet."
          description="The basil on the sill, the fig by the window — start with whichever one you keep forgetting to water."
        />
      )}

      {!isLoading && sorted.length > 0 && (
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
