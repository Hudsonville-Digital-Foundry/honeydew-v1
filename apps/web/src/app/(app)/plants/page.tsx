"use client";

import { EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { usePlants, usePlantsOverdueSummary } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { PlantRow } from "./_components/plant-row";

// Defer the sheets — they pull in the PLANT_SPECIES (~158KB) and PLANT_CARE
// (~47KB) datasets, which would otherwise bloat the initial /plants chunk.
// Both are trigger-driven (open on click) so a tiny load delay is fine.
const AddPlantSheet = dynamic(
  () => import("./_components/add-plant-sheet").then((m) => m.AddPlantSheet),
  { ssr: false },
);
const PlantDetailSheet = dynamic(
  () => import("./_components/plant-detail-sheet").then((m) => m.PlantDetailSheet),
  { ssr: false },
);

export default function PlantsPage() {
  const { homeId, climateZone } = useHomeContext();
  const { data: plants = [], isLoading } = usePlants(homeId);
  const { data: overdueSummary = [] } = usePlantsOverdueSummary(homeId);
  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(null);
  const selectedPlant = plants.find((p) => p.id === selectedPlantId) ?? null;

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
        meta={
          climateZone ? (
            <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium tracking-[0.02em] text-muted-foreground">
              USDA Zone {climateZone}
            </span>
          ) : (
            <Link
              href="/settings"
              className="text-xs font-light text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Set your hardiness zone
            </Link>
          )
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
            <PlantRow key={plant.id} plant={plant} onClick={() => setSelectedPlantId(plant.id)} />
          ))}
        </div>
      )}

      {selectedPlant && (
        <PlantDetailSheet
          plant={selectedPlant}
          open={!!selectedPlant}
          onOpenChange={(o: boolean) => {
            if (!o) setSelectedPlantId(null);
          }}
        />
      )}
    </div>
  );
}
