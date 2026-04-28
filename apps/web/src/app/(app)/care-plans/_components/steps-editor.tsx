"use client";

import type { CarePlanStep, CarePlanStepMaterial } from "@honeydew/core";
import { Button, Card, CardContent, CardHeader, ConfirmDialog } from "@honeydew/ui";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDeleteStep } from "@/lib/hooks/care-plans";
import { StepFormSheet } from "./step-form-sheet";

function cadenceLabel(step: CarePlanStep): string {
  if (step.intervalType === "seasonal") {
    if (!step.season) return "Seasonal";
    return step.season.charAt(0).toUpperCase() + step.season.slice(1);
  }
  return `every ${step.intervalValue} ${step.intervalType}`;
}

export function StepsEditor({
  homeId,
  planId,
  steps,
  materials,
}: {
  homeId: string;
  planId: string;
  steps: CarePlanStep[];
  materials: CarePlanStepMaterial[];
}) {
  const deleteStep = useDeleteStep(homeId, planId);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CarePlanStep | undefined>(undefined);
  const [pendingDelete, setPendingDelete] = useState<CarePlanStep | null>(null);

  const sorted = [...steps].sort((a, b) => a.order - b.order);
  const nextOrder = sorted.length > 0 ? sorted[sorted.length - 1].order + 1 : 0;

  function handleDelete(step: CarePlanStep) {
    setPendingDelete(step);
  }

  return (
    <div className="flex flex-col gap-3">
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">No steps yet. Add the first one below.</p>
      ) : (
        sorted.map((step) => (
          <Card key={step.id}>
            <CardHeader>
              <h3 className="text-base font-medium tracking-[-0.01em] text-foreground">
                {step.order + 1}. {step.title}
              </h3>
              {step.description && (
                <p className="text-sm font-light text-muted-foreground">{step.description}</p>
              )}
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {cadenceLabel(step)}
                {step.needsPlant && <span> · plant-needing</span>}
                {step.category && <span> · {step.category}</span>}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(step)}>
                  <Pencil className="mr-1 h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleDelete(step)}>
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        ))
      )}

      <div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add step
        </Button>
      </div>

      <StepFormSheet
        open={creating}
        onOpenChange={setCreating}
        homeId={homeId}
        planId={planId}
        defaultOrder={nextOrder}
        materials={[]}
      />
      <StepFormSheet
        open={editing !== undefined}
        onOpenChange={(open) => {
          if (!open) setEditing(undefined);
        }}
        homeId={homeId}
        planId={planId}
        step={editing}
        defaultOrder={editing?.order ?? nextOrder}
        materials={editing ? materials.filter((m) => m.stepId === editing.id) : []}
      />
      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete step?"
        description={
          pendingDelete ? `"${pendingDelete.title}" will be removed from this plan.` : undefined
        }
        onConfirm={async () => {
          if (pendingDelete) await deleteStep.mutateAsync(pendingDelete.id);
        }}
      />
    </div>
  );
}
