"use client";

import type { Harvest, Plant, PlantCareGuide } from "@honeydew/core";
import {
  getCurrentSeason,
  getUsdaZone,
  HARVEST_UNITS,
  PLANT_CARE,
  parseUsdaZoneNumber,
} from "@honeydew/core";
import { Badge, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { EditableField } from "@/components/editable-field";
import {
  useCreateHarvest,
  useDeleteHarvest,
  useDeletePlant,
  usePlantHarvests,
  usePlantMaintenanceItems,
  usePlantTasks,
  useRooms,
  useUpdatePlant,
} from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { ZoneCompatibilityRow } from "./zone-compatibility";

type Props = {
  plant: Plant;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function formatDate(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function PlantDetailSheet({ plant, open, onOpenChange }: Props) {
  const { homeId, climateZone } = useHomeContext();
  const { data: rooms = [] } = useRooms(homeId);
  const updatePlant = useUpdatePlant(homeId);
  const deletePlant = useDeletePlant(homeId);
  const { data: harvests = [] } = usePlantHarvests(homeId, plant.id);
  const { data: plantTasks = [] } = usePlantTasks(homeId, plant.id);
  const { data: maintenanceItems = [] } = usePlantMaintenanceItems(homeId, plant.id);
  const createHarvest = useCreateHarvest(homeId);
  const deleteHarvest = useDeleteHarvest(homeId);

  const myHarvests = [...harvests].sort(
    (a, b) => new Date(b.harvestedAt).getTime() - new Date(a.harvestedAt).getTime(),
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            <EditableField
              value={plant.name}
              onSave={(v) => {
                if (v.trim()) {
                  updatePlant.mutate({ id: plant.id, name: v.trim() });
                }
              }}
              placeholder="Plant name"
              className="text-2xl font-light tracking-[-0.02em] text-foreground"
            />
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6 overflow-y-auto">
          {/* Info */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="capitalize">
                {plant.type.replace(/_/g, " ")}
              </Badge>
              {plant.isEdible && (
                <Badge variant="outline" className="text-primary">
                  Edible
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={plant.isFixture}
                onClick={() => updatePlant.mutate({ id: plant.id, isFixture: !plant.isFixture })}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
                  plant.isFixture ? "bg-primary" : "bg-input"
                }`}
              >
                <span
                  className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform ${
                    plant.isFixture ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
              <span className="text-sm">Permanent fixture</span>
            </div>
            <EditableField
              value={plant.species}
              onSave={(v) => updatePlant.mutate({ id: plant.id, species: v.trim() || null })}
              placeholder="Add species…"
              className="text-sm italic"
            />
            <select
              value={plant.roomId ?? ""}
              onChange={(e) => updatePlant.mutate({ id: plant.id, roomId: e.target.value || null })}
              className="w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground focus:border-primary focus:outline-none transition-colors"
            >
              <option value="">No room</option>
              {rooms
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {r.floor ? ` (${r.floor})` : ""}
                  </option>
                ))}
            </select>
            <EditableField
              value={plant.zone}
              onSave={(v) => updatePlant.mutate({ id: plant.id, zone: v.trim() || null })}
              placeholder="Add zone…"
              className="text-sm"
            />
            <EditableField
              value={plant.plantedAt ? new Date(plant.plantedAt).toISOString().slice(0, 10) : null}
              onSave={(v) =>
                updatePlant.mutate({ id: plant.id, plantedAt: v ? new Date(v) : null })
              }
              placeholder="Set planted date"
              type="date"
              className="text-sm"
            />
            <EditableField
              value={plant.notes}
              onSave={(v) => updatePlant.mutate({ id: plant.id, notes: v.trim() || null })}
              placeholder="Add notes…"
              type="textarea"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                await deletePlant.mutateAsync(plant.id);
                onOpenChange(false);
              }}
              className="text-muted-foreground hover:text-destructive flex items-center gap-1.5 text-sm transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete plant
            </button>
          </div>

          <PlantCareSection species={plant.species} />

          <ZoneCompatibilityRow species={plant.species} climateZone={climateZone} />

          <SeasonalCareCalendar climateZone={climateZone} />

          {plantTasks.length > 0 && (
            <>
              <Separator />
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Care tasks</h3>
                <ul className="space-y-1.5">
                  {plantTasks.map((t) => {
                    const overdue =
                      t.dueDate &&
                      t.status !== "done" &&
                      t.status !== "cancelled" &&
                      new Date(t.dueDate).getTime() < Date.now();
                    return (
                      <li key={t.id} className="flex items-center gap-2">
                        {overdue && (
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive shrink-0" />
                        )}
                        <span className="text-sm text-foreground truncate">{t.title}</span>
                        {t.dueDate && (
                          <span className="ml-auto text-xs text-muted-foreground shrink-0">
                            {formatDate(t.dueDate)}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          )}

          <Separator />
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Care plan tasks</h3>
            {maintenanceItems.length === 0 ? (
              <p className="text-muted-foreground text-sm">No care plan tasks yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {maintenanceItems.map((item) => (
                  <li key={item.id} className="text-sm">
                    <div className="font-medium text-foreground">{item.title}</div>
                    {(item.season || item.nextDueAt) && (
                      <div className="text-muted-foreground text-xs">
                        {item.season ? `Season: ${item.season}` : null}
                        {item.season && item.nextDueAt ? " · " : null}
                        {item.nextDueAt
                          ? `Next due ${formatDate(item.nextDueAt)}`
                          : null}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Harvests — only for edible plants */}
          {plant.isEdible && (
            <>
              <Separator />
              <div className="space-y-3">
                <h3 className="text-sm font-medium">Harvests</h3>
                <LogHarvestForm
                  onLog={(quantity, unit, date, notes) => {
                    createHarvest.mutate({
                      plantId: plant.id,
                      harvestedAt: date,
                      quantity: quantity ?? undefined,
                      unit: unit ?? undefined,
                      notes: notes ?? undefined,
                    });
                  }}
                />
                {myHarvests.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No harvests logged yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {myHarvests.map((h) => (
                      <li key={h.id} className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span className="text-sm">
                            {h.quantity != null
                              ? `${h.quantity} ${h.unit ?? ""}`.trim()
                              : "Harvest"}
                          </span>
                          <span className="text-muted-foreground ml-2 text-xs">
                            {formatDate(h.harvestedAt)}
                          </span>
                          {h.notes && (
                            <p className="text-muted-foreground mt-0.5 text-xs">{h.notes}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            deleteHarvest.mutate({ plantId: plant.id, harvestId: h.id })
                          }
                          className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                          aria-label="Delete harvest"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── PlantCareSection ─────────────────────────────────────────────────────────

const CARE_FIELDS: { key: keyof PlantCareGuide; label: string; icon: string }[] = [
  { key: "water", label: "Water", icon: "💧" },
  { key: "light", label: "Light", icon: "☀️" },
  { key: "temperature", label: "Temperature", icon: "🌡️" },
  { key: "humidity", label: "Humidity", icon: "💦" },
  { key: "soil", label: "Soil", icon: "🪴" },
  { key: "fertilizer", label: "Fertilizer", icon: "🌿" },
  { key: "pruning", label: "Pruning", icon: "✂️" },
  { key: "notes", label: "Notes", icon: "📝" },
];

function PlantCareSection({ species }: { species: string | null }) {
  if (!species) {
    return (
      <>
        <Separator />
        <p className="text-muted-foreground text-sm italic">Set a species to see care guidance</p>
      </>
    );
  }

  const guide = PLANT_CARE[species];
  if (!guide) return null;

  return (
    <>
      <Separator />
      <div className="space-y-3">
        <h3 className="text-sm font-medium">Care</h3>
        <dl className="space-y-2.5">
          {CARE_FIELDS.map(({ key, label, icon }) => {
            const value = guide[key];
            if (!value) return null;
            return (
              <div key={key} className="flex gap-2.5 text-sm">
                <span aria-hidden className="shrink-0 leading-5">
                  {icon}
                </span>
                <div className="min-w-0 flex-1">
                  <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
                  <dd className="text-foreground">{value}</dd>
                </div>
              </div>
            );
          })}
        </dl>
      </div>
    </>
  );
}

// ─── SeasonalCareCalendar ─────────────────────────────────────────────────────

const SEASONS = [
  { key: "spring", label: "Spring", icon: "🌱" },
  { key: "summer", label: "Summer", icon: "☀️" },
  { key: "fall", label: "Fall", icon: "🍂" },
  { key: "winter", label: "Winter", icon: "❄️" },
] as const;

function SeasonalCareCalendar({ climateZone }: { climateZone: string | null }) {
  const homeZone = parseUsdaZoneNumber(climateZone);
  const usdaZone = getUsdaZone(homeZone);
  // Initialize with the current season expanded; subsequent toggles flow
  // through state so user clicks aren't snapped back on parent re-renders.
  const [openKey, setOpenKey] = useState<(typeof SEASONS)[number]["key"] | null>(() =>
    usdaZone ? getCurrentSeason() : null,
  );

  if (!usdaZone) return null;

  return (
    <>
      <Separator />
      <div className="space-y-2">
        <h3 className="text-sm font-medium">Seasonal care · Zone {climateZone}</h3>
        <div className="space-y-1.5">
          {SEASONS.map(({ key, label, icon }) => {
            const tasks = usdaZone.seasonalCare[key];
            if (!tasks || tasks.length === 0) return null;
            const isOpen = openKey === key;
            return (
              <details
                key={key}
                open={isOpen}
                onToggle={(e) => {
                  const willBeOpen = (e.currentTarget as HTMLDetailsElement).open;
                  setOpenKey((prev) => (willBeOpen ? key : prev === key ? null : prev));
                }}
                className="border-border/60 rounded-md border px-3 py-2 text-sm [&[open]>summary>span:last-child]:rotate-90"
              >
                <summary className="flex cursor-pointer items-center gap-2 font-medium list-none">
                  <span aria-hidden>{icon}</span>
                  <span className="flex-1">{label}</span>
                  <span className="text-muted-foreground text-xs">{tasks.length}</span>
                  <span aria-hidden className="text-muted-foreground transition-transform">
                    ›
                  </span>
                </summary>
                <ul className="mt-2 space-y-1.5 pl-6 text-sm font-light text-muted-foreground">
                  {tasks.map((t) => (
                    <li key={t} className="list-disc">
                      {t}
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </div>
      </div>
    </>
  );
}

// ─── LogHarvestForm ────────────────────────────────────────────────────────────

type LogHarvestFormProps = {
  onLog: (quantity: number | null, unit: Harvest["unit"], date: Date, notes: string | null) => void;
};

function LogHarvestForm({ onLog }: LogHarvestFormProps) {
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<Harvest["unit"]>("count");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onLog(quantity ? Number(quantity) : null, unit, new Date(date), notes.trim() || null);
    setQuantity("");
    setUnit("count");
    setDate(new Date().toISOString().slice(0, 10));
    setNotes("");
  }

  return (
    <form onSubmit={handleSubmit} className="border-border space-y-2 rounded-md border p-3">
      <div className="flex gap-2">
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Qty"
          min="0"
          step="any"
          className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring w-24 rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
        <select
          value={unit ?? "count"}
          onChange={(e) => setUnit(e.target.value as Harvest["unit"])}
          className="border-input bg-background focus-visible:ring-ring flex-1 rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          {HARVEST_UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="border-input bg-background focus-visible:ring-ring rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
      </div>
      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes (optional)"
        className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded border px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
      />
      <button
        type="submit"
        className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-white transition-transform hover:scale-[1.02]"
      >
        Log harvest
      </button>
    </form>
  );
}
