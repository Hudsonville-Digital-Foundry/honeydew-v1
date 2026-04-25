"use client";

import type { IntervalType, Season } from "@honeydew/core";
import { calculateNextDueAt } from "@honeydew/core";
import {
  Button,
  cn,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@honeydew/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useCreateMaintenanceItem, useInventoryItems } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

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

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

type Props = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

export function AddItemSheet({ open: openProp, onOpenChange, hideTrigger }: Props = {}) {
  const { homeId } = useDb();
  const createItem = useCreateMaintenanceItem(homeId);
  const { data: inventoryItems = [] } = useInventoryItems(homeId);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [intervalKey, setIntervalKey] = useState("Monthly");
  const [inventoryItemId, setInventoryItemId] = useState<string | null>(null);

  const selectedInterval =
    INTERVAL_OPTIONS.find((o) => o.label === intervalKey) ?? INTERVAL_OPTIONS[0];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const season = SEASON_FOR_LABEL[intervalKey];
    const nextDue = calculateNextDueAt(
      selectedInterval.type,
      selectedInterval.value,
      null,
      season ?? null,
    );
    createItem.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      intervalType: selectedInterval.type,
      intervalValue: selectedInterval.value,
      season,
      nextDueAt: nextDue ?? undefined,
      inventoryItemId: inventoryItemId ?? undefined,
    });
    setTitle("");
    setDescription("");
    setIntervalKey("Monthly");
    setInventoryItemId(null);
    setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <SheetTrigger asChild>
          <Button variant="anchor" size="pill-sm">
            <Plus className="h-4 w-4" />
            Add an item
          </Button>
        </SheetTrigger>
      )}

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add a maintenance item</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="title"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              What needs remembering
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Replace HVAC filter"
              className={ghostInputClass}
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="description"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              Notes
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes, if you want them."
              rows={3}
              className={cn(ghostInputClass, "resize-none")}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="interval"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              How often
            </label>
            <select
              id="interval"
              value={intervalKey}
              onChange={(e) => setIntervalKey(e.target.value)}
              className={ghostInputClass}
            >
              {INTERVAL_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.label}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="inv-link"
              className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
            >
              Linked to
            </label>
            <select
              id="inv-link"
              value={inventoryItemId ?? ""}
              onChange={(e) => setInventoryItemId(e.target.value || null)}
              className="w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
            >
              <option value="">No appliance (optional)</option>
              {inventoryItems.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.name}
                  {inv.manufacturer ? ` — ${inv.manufacturer}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="submit"
              variant="anchor"
              size="pill"
              disabled={!title.trim()}
              className="flex-1"
            >
              Add it
            </Button>
            <Button type="button" variant="whisper" size="pill" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
