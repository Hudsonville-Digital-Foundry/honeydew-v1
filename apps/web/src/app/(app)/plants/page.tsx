"use client";

import type { Plant, PlantTask, Task } from "@honeydew/core";
import { useState } from "react";
import { usePlantTasks, usePlants, useTasks } from "@/lib/db";
import { AddPlantSheet } from "./_components/add-plant-sheet";
import { PlantDetailSheet } from "./_components/plant-detail-sheet";
import { PlantRow } from "./_components/plant-row";

function isOverdue(plantId: string, plantTaskLinks: PlantTask[], tasks: Task[]): boolean {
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
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Plants</h1>
          <p className="mt-1 text-sm font-light text-aether-text-muted">
            {plants.length === 0
              ? "Nothing growing yet"
              : `${plants.length} ${plants.length === 1 ? "plant" : "plants"} in the home`}
          </p>
        </div>
        <AddPlantSheet />
      </div>

      {plants.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-aether-text tracking-[-0.02em]">No plants yet.</p>
          <p className="max-w-sm text-sm font-light text-aether-text-muted">
            The basil on the sill, the fig by the window — start with whichever one you keep
            forgetting to water.
          </p>
        </div>
      )}

      {sorted.length > 0 && (
        <div className="rounded-2xl bg-card px-5 whisper-lift">
          {sorted.map((plant) => (
            <PlantRow
              key={plant.id}
              plant={plant}
              plantTasks={plantTaskLinks.filter((pt) => pt.plantId === plant.id)}
              tasks={tasks}
              onClick={() => setSelectedPlant(plant)}
            />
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
