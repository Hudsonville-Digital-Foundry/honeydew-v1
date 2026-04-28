"use client";

import {
  Button,
  cn,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
} from "@honeydew/ui";
import { useState } from "react";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { useAvZones, useCreateZone } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { ZoneDetailSheet } from "./zone-detail-sheet";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

const SKELETON_KEYS = ["s1", "s2", "s3"] as const;

export function AvTab() {
  const { homeId } = useHomeContext();
  const { data: zones = [], isLoading } = useAvZones(homeId);
  const createZone = useCreateZone(homeId);
  const [detailZoneId, setDetailZoneId] = useState<string | null>(null);
  const detailZone = zones.find((z) => z.id === detailZoneId) ?? null;
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const zone = await createZone.mutateAsync({ name: trimmed });
    setNewName("");
    setAddOpen(false);
    setDetailZoneId(zone.id);
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {SKELETON_KEYS.map((k) => (
          <Skeleton key={k} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {zones.length} {zones.length === 1 ? "zone" : "zones"}
        </p>
        <Sheet open={addOpen} onOpenChange={setAddOpen}>
          <SheetTrigger asChild>
            <Button variant="anchor" size="pill-sm">
              <MSym name="add" size={14} />
              Add zone
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Add a zone</SheetTitle>
            </SheetHeader>
            <form onSubmit={handleQuickAdd} className="mt-8 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="zone-name"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Zone name
                </label>
                <input
                  id="zone-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Living room"
                  className={ghostInputClass}
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button
                  type="submit"
                  variant="anchor"
                  size="pill"
                  disabled={!newName.trim() || createZone.isPending}
                  className="flex-1"
                >
                  Add it
                </Button>
                <Button
                  type="button"
                  variant="whisper"
                  size="pill"
                  onClick={() => setAddOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </SheetContent>
        </Sheet>
      </div>

      {zones.length === 0 ? (
        <KodamaCard className="p-8 text-center">
          <MSym name="speaker" size={36} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No zones yet. Group your speakers by room or area to keep things tidy.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
            Add your first zone
          </Button>
        </KodamaCard>
      ) : (
        <div className="space-y-2">
          {zones.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => setDetailZoneId(z.id)}
              className="w-full text-left"
            >
              <KodamaCard variant="flat" className={cn("p-4 transition-colors hover:bg-accent/40")}>
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-serif text-base text-foreground">{z.name}</div>
                  </div>
                  <MSym name="chevron_right" size={18} className="text-muted-foreground" />
                </div>
              </KodamaCard>
            </button>
          ))}
        </div>
      )}

      {detailZone && (
        <ZoneDetailSheet zone={detailZone} homeId={homeId} onClose={() => setDetailZoneId(null)} />
      )}
    </div>
  );
}
