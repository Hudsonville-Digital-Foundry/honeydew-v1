"use client";

import type { Plant } from "@honeydew/core";
import { Separator } from "@honeydew/ui";
import { useState } from "react";
import { usePlantTasks, usePlants, useTasks } from "@/lib/db";
import { AddPlantSheet } from "./_components/add-plant-sheet";
import { PlantDetailSheet } from "./_components/plant-detail-sheet";
import { PlantRow } from "./_components/plant-row";

function isOverdue(plantId: string, plantTaskLinks: { plantId: string; taskId: string }[], tasks: { id: string; dueDate: Date | null; status: string }[]): boolean {
  const now = new Date();
  const linkedIds = new Set(
    plantTaskLinks.filter((pt) => pt.plantId === plantId).map((pt) => pt.taskId),
  );
  return tasks.some(
    (t) =>
      linkedIds.has(t.id) &&
      t.status !== "done" &&
      t.status !== "cancelled" &&
      t.dueDate !== null &&
      t.dueDate < now,
  );
}

export default function PlantsPage() {
  const { data: plants } = usePlants();
  const { data: plantTaskLinks } = usePlantTasks();
  const { data: tasks } = useTasks();
  const [selectedPlant, setSelectedPlant] = useState<Plant | null>(null);

  const sorted = [...plants].sort((a, b) => {
    const aOverdue = isOverdue(a.id, plantTaskLinks, tasks);
    const bOverdue = isOverdue(b.id, plantTaskLinks, tasks);
    if (aOverdue && !bOverdue) return -1;
    if (!aOverdue && bOverdue) return 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Plants</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {plants.length === 0
              ? "No plants yet"
              : `${plants.length} plant${plants.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <AddPlantSheet />
      </div>

      {plants.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-sm">No plants yet.</p>
          <p className="text-sm">Add your first plant to get started.</p>
        </div>
      )}

      {sorted.length > 0 && (
        <div className="bg-card border-border rounded-lg border px-4">
          {sorted.map((plant, i) => (
            <div key={plant.id}>
              {i > 0 && <Separator />}
              <PlantRow
                plant={plant}
                plantTasks={plantTaskLinks.filter((pt) => pt.plantId === plant.id)}
                tasks={tasks}
                onClick={() => setSelectedPlant(plant)}
              />
            </div>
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
