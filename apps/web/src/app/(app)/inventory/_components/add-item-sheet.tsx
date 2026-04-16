"use client";

import type { InventoryCategory, InventoryCondition } from "@honeydew/core";
import { INVENTORY_CATEGORIES, INVENTORY_CONDITIONS } from "@honeydew/core";
import { Button, cn, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@honeydew/ui";
import { ChevronDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDb, useInventoryItems, useRooms } from "@/lib/db";

const CATEGORY_LABELS: Record<string, string> = {
  hvac: "HVAC",
  plumbing: "Plumbing",
  electrical: "Electrical",
  roofing: "Roofing",
  appliance: "Appliance",
  fixture: "Fixture",
  structural: "Structural",
  exterior: "Exterior",
  safety: "Safety",
  other: "Other",
};

const CONDITION_LABELS: Record<string, string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  needs_replacement: "Needs replacement",
};

const ghostInputClass =
  "w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors";

function pillClass(selected: boolean) {
  return cn(
    "rounded-full px-3 py-1.5 text-xs transition-colors",
    selected
      ? "bg-aether-mint-soft text-aether-forest-deep"
      : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
  );
}

function resetForm() {
  return {
    name: "",
    category: null as InventoryCategory | null,
    manufacturer: "",
    modelNumber: "",
    serialNumber: "",
    installDate: "",
    purchasePrice: "",
    warrantyExpiresAt: "",
    condition: null as InventoryCondition | null,
    color: "",
    dimensions: "",
    notes: "",
  };
}

export function AddItemSheet() {
  const router = useRouter();
  const { homeId } = useDb();
  const { collection } = useInventoryItems();
  const { data: rooms } = useRooms();
  const [open, setOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [fields, setFields] = useState(resetForm);
  const [roomId, setRoomId] = useState<string | null>(null);

  function set<K extends keyof ReturnType<typeof resetForm>>(
    key: K,
    value: ReturnType<typeof resetForm>[K],
  ) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  function handleClose(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setFields(resetForm());
      setRoomId(null);
      setShowMore(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fields.name.trim()) return;

    const id = crypto.randomUUID();
    const now = new Date();

    collection.insert({
      id,
      homeId,
      name: fields.name.trim(),
      category: fields.category,
      location: null,
      roomId,
      manufacturer: fields.manufacturer.trim() || null,
      modelNumber: fields.modelNumber.trim() || null,
      serialNumber: fields.serialNumber.trim() || null,
      installDate: fields.installDate ? new Date(fields.installDate) : null,
      purchasePrice: fields.purchasePrice
        ? Math.round(parseFloat(fields.purchasePrice) * 100)
        : null,
      warrantyExpiresAt: fields.warrantyExpiresAt ? new Date(fields.warrantyExpiresAt) : null,
      condition: fields.condition,
      color: fields.color.trim() || null,
      dimensions: fields.dimensions.trim() || null,
      notes: fields.notes.trim() || null,
      createdAt: now,
      updatedAt: now,
    });

    handleClose(false);
    router.push(`/inventory/${id}`);
  }

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetTrigger asChild>
        <Button variant="anchor" size="pill-sm">
          <Plus className="h-4 w-4" />
          Add an item
        </Button>
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add an inventory item</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-6">
          {/* Name */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="item-name"
              className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
            >
              Name
            </label>
            <input
              id="item-name"
              type="text"
              value={fields.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Lennox HVAC Unit"
              className={ghostInputClass}
              required
            />
          </div>

          {/* Category */}
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
              Category
            </p>
            <div className="flex flex-wrap gap-2">
              {INVENTORY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={pillClass(fields.category === cat)}
                  onClick={() => set("category", fields.category === cat ? null : cat)}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Room */}
          <div className="flex flex-col gap-2">
            <label htmlFor="inv-room" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
              Room
            </label>
            <select
              id="inv-room"
              value={roomId ?? ""}
              onChange={(e) => setRoomId(e.target.value || null)}
              className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
            >
              <option value="">No room (optional)</option>
              {rooms
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}{r.floor ? ` (${r.floor})` : ""}
                  </option>
                ))}
            </select>
          </div>

          {/* Manufacturer */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="item-manufacturer"
              className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
            >
              Manufacturer
            </label>
            <input
              id="item-manufacturer"
              type="text"
              value={fields.manufacturer}
              onChange={(e) => set("manufacturer", e.target.value)}
              placeholder="e.g. Lennox"
              className={ghostInputClass}
            />
          </div>

          {/* Model number */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="item-model"
              className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
            >
              Model number
            </label>
            <input
              id="item-model"
              type="text"
              value={fields.modelNumber}
              onChange={(e) => set("modelNumber", e.target.value)}
              placeholder="e.g. XC21-048"
              className={ghostInputClass}
            />
          </div>

          {/* More details toggle */}
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="flex items-center gap-1 text-xs text-aether-text-muted hover:text-aether-text transition-colors self-start"
          >
            <ChevronDown
              className={cn("h-3.5 w-3.5 transition-transform", showMore && "rotate-180")}
            />
            More details
          </button>

          {/* Expandable section */}
          {showMore && (
            <div className="flex flex-col gap-6 border-t border-aether-outline/20 pt-5">
              {/* Serial number */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="item-serial"
                  className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
                >
                  Serial number
                </label>
                <input
                  id="item-serial"
                  type="text"
                  value={fields.serialNumber}
                  onChange={(e) => set("serialNumber", e.target.value)}
                  placeholder="e.g. 1234567890"
                  className={ghostInputClass}
                />
              </div>

              {/* Install date */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="item-install-date"
                  className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
                >
                  Install date
                </label>
                <input
                  id="item-install-date"
                  type="date"
                  value={fields.installDate}
                  onChange={(e) => set("installDate", e.target.value)}
                  className={ghostInputClass}
                />
              </div>

              {/* Purchase price */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="item-price"
                  className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
                >
                  Purchase price
                </label>
                <input
                  id="item-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={fields.purchasePrice}
                  onChange={(e) => set("purchasePrice", e.target.value)}
                  placeholder="0.00"
                  className={ghostInputClass}
                />
              </div>

              {/* Warranty expiry */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="item-warranty"
                  className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
                >
                  Warranty expiry
                </label>
                <input
                  id="item-warranty"
                  type="date"
                  value={fields.warrantyExpiresAt}
                  onChange={(e) => set("warrantyExpiresAt", e.target.value)}
                  className={ghostInputClass}
                />
              </div>

              {/* Condition */}
              <div className="flex flex-col gap-2">
                <p className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
                  Condition
                </p>
                <div className="flex flex-wrap gap-2">
                  {INVENTORY_CONDITIONS.map((cond) => (
                    <button
                      key={cond}
                      type="button"
                      className={pillClass(fields.condition === cond)}
                      onClick={() => set("condition", fields.condition === cond ? null : cond)}
                    >
                      {CONDITION_LABELS[cond]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="item-color"
                  className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
                >
                  Color
                </label>
                <input
                  id="item-color"
                  type="text"
                  value={fields.color}
                  onChange={(e) => set("color", e.target.value)}
                  placeholder="e.g. White"
                  className={ghostInputClass}
                />
              </div>

              {/* Dimensions */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="item-dimensions"
                  className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
                >
                  Dimensions
                </label>
                <input
                  id="item-dimensions"
                  type="text"
                  value={fields.dimensions}
                  onChange={(e) => set("dimensions", e.target.value)}
                  placeholder="e.g. 36 × 24 × 48 in"
                  className={ghostInputClass}
                />
              </div>

              {/* Notes */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="item-notes"
                  className="text-xs font-medium text-aether-text-muted tracking-[0.02em]"
                >
                  Notes
                </label>
                <textarea
                  id="item-notes"
                  value={fields.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  placeholder="Anything else worth remembering."
                  rows={3}
                  className={cn(ghostInputClass, "resize-none")}
                />
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              type="submit"
              variant="anchor"
              size="pill"
              disabled={!fields.name.trim()}
              className="flex-1"
            >
              Add it
            </Button>
            <Button type="button" variant="whisper" size="pill" onClick={() => handleClose(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
