"use client";

import { Button } from "@honeydew/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCreateCustomPlan } from "@/lib/hooks/care-plans";

const CATEGORIES = ["lawn", "pool", "hvac", "garden_bed", "exterior", "other"] as const;

const inputClasses =
  "border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

const selectClasses =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground focus:border-primary focus:outline-none transition-colors";

export function PlanForm({ homeId }: { homeId: string }) {
  const router = useRouter();
  const create = useCreateCustomPlan(homeId);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("other");
  const [zoneMin, setZoneMin] = useState("");
  const [zoneMax, setZoneMax] = useState("");

  const pending = create.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const plan = await create.mutateAsync({
      name: name.trim(),
      description: description.trim() || undefined,
      category,
      applicableZonesMin: zoneMin ? Number.parseInt(zoneMin, 10) : undefined,
      applicableZonesMax: zoneMax ? Number.parseInt(zoneMax, 10) : undefined,
    });
    router.push(`/care-plans/plan/${plan.id}/edit`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="plan-name" className="text-sm font-medium">
          Name <span className="text-destructive">*</span>
        </label>
        <input
          id="plan-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Backyard lawn care"
          required
          className={inputClasses}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="plan-description" className="text-sm font-medium">
          Description
        </label>
        <textarea
          id="plan-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What does this plan cover?"
          rows={3}
          className={inputClasses}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="plan-category" className="text-sm font-medium">
          Category
        </label>
        <select
          id="plan-category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={selectClasses}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.replace(/_/g, " ")}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-zone-min" className="text-sm font-medium">
            Zone min
          </label>
          <input
            id="plan-zone-min"
            type="number"
            min={1}
            max={13}
            value={zoneMin}
            onChange={(e) => setZoneMin(e.target.value)}
            placeholder="optional"
            className={inputClasses}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-zone-max" className="text-sm font-medium">
            Zone max
          </label>
          <input
            id="plan-zone-max"
            type="number"
            min={1}
            max={13}
            value={zoneMax}
            onChange={(e) => setZoneMax(e.target.value)}
            placeholder="optional"
            className={inputClasses}
          />
        </div>
      </div>

      <div className="pt-2">
        <Button type="submit" disabled={pending || !name.trim()}>
          {pending ? "Creating…" : "Create plan and add steps"}
        </Button>
      </div>
    </form>
  );
}
