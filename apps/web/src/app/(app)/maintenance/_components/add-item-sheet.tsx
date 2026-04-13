"use client";

import type { IntervalType, Season } from "@honeydew/core";
import { calculateNextDueAt } from "@honeydew/core";
import { Button, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@honeydew/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useDb, useMaintenanceItems } from "@/lib/db";

const INTERVAL_OPTIONS: { label: string; type: IntervalType; value: number }[] = [
  { label: "Monthly", type: "months", value: 1 },
  { label: "Quarterly", type: "months", value: 3 },
  { label: "Every 6 months", type: "months", value: 6 },
  { label: "Annual", type: "months", value: 12 },
  { label: "Weekly", type: "weeks", value: 1 },
  { label: "Spring", type: "seasonal", value: 1 },
  { label: "Summer", type: "seasonal", value: 1 },
  { label: "Fall", type: "seasonal", value: 1 },
  { label: "Winter", type: "seasonal", value: 1 },
];

const SEASON_FOR_LABEL: Record<string, Season> = {
  Spring: "spring",
  Summer: "summer",
  Fall: "fall",
  Winter: "winter",
};

export function AddItemSheet() {
  const { homeId } = useDb();
  const { collection } = useMaintenanceItems();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [intervalKey, setIntervalKey] = useState("Monthly");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedInterval =
    INTERVAL_OPTIONS.find((o) => o.label === intervalKey) ?? INTERVAL_OPTIONS[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const now = new Date();
      const season = SEASON_FOR_LABEL[intervalKey] ?? null;
      const tx = collection.insert({
        id: crypto.randomUUID(),
        homeId,
        title: title.trim(),
        description: description.trim() || null,
        intervalType: selectedInterval.type,
        intervalValue: selectedInterval.value,
        season,
        lastCompletedAt: null,
        nextDueAt: calculateNextDueAt(selectedInterval.type, selectedInterval.value, null, season),
        createdAt: now,
        updatedAt: now,
      });
      await tx.isPersisted.promise;
      setTitle("");
      setDescription("");
      setIntervalKey("Monthly");
      setOpen(false);
    } catch {
      setError("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="sm">
          <Plus className="mr-1.5 h-4 w-4" />
          Add item
        </Button>
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add maintenance item</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="title" className="text-sm font-medium">
              Title <span className="text-destructive">*</span>
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Check sump pump"
              className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="description" className="text-sm font-medium">
              Description
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes or reminders"
              rows={3}
              className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="interval" className="text-sm font-medium">
              Frequency
            </label>
            <select
              id="interval"
              value={intervalKey}
              onChange={(e) => setIntervalKey(e.target.value)}
              className="border-input bg-background ring-offset-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {INTERVAL_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.label}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="text-destructive text-sm">{error}</p>}

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving || !title.trim()} className="flex-1">
              {saving ? "Saving…" : "Save item"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
