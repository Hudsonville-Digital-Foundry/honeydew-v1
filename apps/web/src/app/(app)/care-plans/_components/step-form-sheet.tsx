"use client";

import type { CarePlanStep, CarePlanStepMaterial } from "@honeydew/core";
import { Button, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  useAddMaterial,
  useCreateStep,
  useRemoveMaterial,
  useUpdateMaterial,
  useUpdateStep,
} from "@/lib/hooks/care-plans";

const inputClasses =
  "border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

const selectClasses =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground focus:border-primary focus:outline-none transition-colors";

type IntervalType = "days" | "weeks" | "months" | "seasonal";
type Season = "spring" | "summer" | "fall" | "winter";

type StepFormSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  homeId: string;
  planId: string;
  step?: CarePlanStep;
  defaultOrder: number;
  materials: CarePlanStepMaterial[];
};

export function StepFormSheet({
  open,
  onOpenChange,
  homeId,
  planId,
  step,
  defaultOrder,
  materials,
}: StepFormSheetProps) {
  const createStep = useCreateStep(homeId, planId);
  const updateStep = useUpdateStep(homeId, planId);
  const addMaterial = useAddMaterial(homeId, planId);
  const updateMaterial = useUpdateMaterial(homeId, planId);
  const removeMaterial = useRemoveMaterial(homeId, planId);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [intervalType, setIntervalType] = useState<IntervalType>("seasonal");
  const [intervalValue, setIntervalValue] = useState("1");
  const [season, setSeason] = useState<Season>("spring");
  const [estimatedMinutes, setEstimatedMinutes] = useState("");
  const [needsPlant, setNeedsPlant] = useState(false);
  const [category, setCategory] = useState("");

  // Reset/prefill when opened
  useEffect(() => {
    if (!open) return;
    if (step) {
      setTitle(step.title);
      setDescription(step.description ?? "");
      setIntervalType(step.intervalType);
      setIntervalValue(String(step.intervalValue));
      setSeason((step.season ?? "spring") as Season);
      setEstimatedMinutes(step.estimatedMinutes ? String(step.estimatedMinutes) : "");
      setNeedsPlant(step.needsPlant);
      setCategory(step.category ?? "");
    } else {
      setTitle("");
      setDescription("");
      setIntervalType("seasonal");
      setIntervalValue("1");
      setSeason("spring");
      setEstimatedMinutes("");
      setNeedsPlant(false);
      setCategory("");
    }
  }, [open, step]);

  const pending = createStep.isPending || updateStep.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      intervalType,
      intervalValue: Number.parseInt(intervalValue, 10) || 1,
      season: intervalType === "seasonal" ? season : undefined,
      estimatedMinutes: estimatedMinutes ? Number.parseInt(estimatedMinutes, 10) : undefined,
      needsPlant,
      category: category.trim() || undefined,
    };

    if (step) {
      await updateStep.mutateAsync({ stepId: step.id, ...payload });
    } else {
      await createStep.mutateAsync({ order: defaultOrder, ...payload });
    }
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{step ? "Edit step" : "Add step"}</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="step-title" className="text-sm font-medium">
              Title <span className="text-destructive">*</span>
            </label>
            <input
              id="step-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Apply pre-emergent"
              required
              className={inputClasses}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="step-description" className="text-sm font-medium">
              Description
            </label>
            <textarea
              id="step-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className={inputClasses}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="step-interval-type" className="text-sm font-medium">
              Cadence
            </label>
            <select
              id="step-interval-type"
              value={intervalType}
              onChange={(e) => setIntervalType(e.target.value as IntervalType)}
              className={selectClasses}
            >
              <option value="days">Every N days</option>
              <option value="weeks">Every N weeks</option>
              <option value="months">Every N months</option>
              <option value="seasonal">Seasonal</option>
            </select>
          </div>

          {intervalType !== "seasonal" ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="step-interval-value" className="text-sm font-medium">
                Every
              </label>
              <input
                id="step-interval-value"
                type="number"
                min={1}
                value={intervalValue}
                onChange={(e) => setIntervalValue(e.target.value)}
                className={inputClasses}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="step-season" className="text-sm font-medium">
                Season
              </label>
              <select
                id="step-season"
                value={season}
                onChange={(e) => setSeason(e.target.value as Season)}
                className={selectClasses}
              >
                <option value="spring">Spring</option>
                <option value="summer">Summer</option>
                <option value="fall">Fall</option>
                <option value="winter">Winter</option>
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="step-estimated" className="text-sm font-medium">
              Estimated minutes
            </label>
            <input
              id="step-estimated"
              type="number"
              min={1}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              placeholder="optional"
              className={inputClasses}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="step-category" className="text-sm font-medium">
              Category
            </label>
            <input
              id="step-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. fertilization, mowing"
              className={inputClasses}
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={needsPlant}
              onClick={() => setNeedsPlant((v) => !v)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
                needsPlant ? "bg-primary" : "bg-input"
              }`}
            >
              <span
                className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform ${
                  needsPlant ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
            <span className="text-sm font-medium">Step targets a specific plant</span>
          </div>

          {step ? (
            <div className="flex flex-col gap-3 border-t pt-4">
              <h3 className="text-sm font-semibold">Materials</h3>
              {materials.length === 0 ? (
                <p className="text-xs text-muted-foreground">No materials yet.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {materials.map((m) => (
                    <MaterialRow
                      key={m.id}
                      material={m}
                      onSave={(patch) =>
                        updateMaterial.mutateAsync({
                          stepId: step.id,
                          materialId: m.id,
                          ...patch,
                        })
                      }
                      onRemove={() =>
                        removeMaterial.mutateAsync({ stepId: step.id, materialId: m.id })
                      }
                    />
                  ))}
                </ul>
              )}
              <NewMaterialForm
                onAdd={(input) => addMaterial.mutateAsync({ stepId: step.id, ...input })}
                pending={addMaterial.isPending}
              />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Add the step first, then add materials.</p>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="submit" disabled={pending || !title.trim()} className="flex-1">
              {pending ? "Saving…" : step ? "Save changes" : "Add step"}
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

type MaterialPatch = {
  name?: string;
  brand?: string;
  quantity?: number;
  unit?: string;
};

function MaterialRow({
  material,
  onSave,
  onRemove,
}: {
  material: CarePlanStepMaterial;
  onSave: (patch: MaterialPatch) => Promise<unknown>;
  onRemove: () => Promise<unknown>;
}) {
  const [name, setName] = useState(material.name);
  const [brand, setBrand] = useState(material.brand ?? "");
  const [quantity, setQuantity] = useState(
    material.quantity != null ? String(material.quantity) : "",
  );
  const [unit, setUnit] = useState(material.unit ?? "");
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    setName(material.name);
    setBrand(material.brand ?? "");
    setQuantity(material.quantity != null ? String(material.quantity) : "");
    setUnit(material.unit ?? "");
  }, [material]);

  const dirty =
    name !== material.name ||
    brand !== (material.brand ?? "") ||
    quantity !== (material.quantity != null ? String(material.quantity) : "") ||
    unit !== (material.unit ?? "");

  async function handleSave() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const qNum = quantity.trim() ? Number.parseFloat(quantity) : Number.NaN;
      await onSave({
        name: name.trim(),
        brand: brand.trim() || undefined,
        quantity: Number.isFinite(qNum) ? qNum : undefined,
        unit: unit.trim() || undefined,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    setRemoving(true);
    try {
      await onRemove();
    } finally {
      setRemoving(false);
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-md border border-border/40 p-2">
      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className={inputClasses}
        />
        <input
          type="text"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          placeholder="Brand"
          className={inputClasses}
        />
        <input
          type="number"
          step="any"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Qty"
          className={inputClasses}
        />
        <input
          type="text"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="Unit"
          className={inputClasses}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!dirty || saving || !name.trim()}
          onClick={handleSave}
        >
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleRemove}
          disabled={removing}
          aria-label="Remove material"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    </li>
  );
}

function NewMaterialForm({
  onAdd,
  pending,
}: {
  onAdd: (input: {
    name: string;
    brand?: string;
    quantity?: number;
    unit?: string;
  }) => Promise<unknown>;
  pending: boolean;
}) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");

  async function handleAdd() {
    if (!name.trim()) return;
    const qNum = quantity.trim() ? Number.parseFloat(quantity) : Number.NaN;
    await onAdd({
      name: name.trim(),
      brand: brand.trim() || undefined,
      quantity: Number.isFinite(qNum) ? qNum : undefined,
      unit: unit.trim() || undefined,
    });
    setName("");
    setBrand("");
    setQuantity("");
    setUnit("");
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-dashed border-border/40 p-2">
      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className={inputClasses}
        />
        <input
          type="text"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          placeholder="Brand"
          className={inputClasses}
        />
        <input
          type="number"
          step="any"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Qty"
          className={inputClasses}
        />
        <input
          type="text"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="Unit"
          className={inputClasses}
        />
      </div>
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={handleAdd} disabled={pending || !name.trim()}>
          <Plus className="mr-1 h-3.5 w-3.5" />
          {pending ? "Adding…" : "Add material"}
        </Button>
      </div>
    </div>
  );
}
