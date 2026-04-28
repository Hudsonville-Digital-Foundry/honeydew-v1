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
import { useCreateCabinet, useLvCabinets, useRooms } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { CabinetDetailSheet } from "./cabinet-detail-sheet";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

const SKELETON_KEYS = ["s1", "s2", "s3"] as const;

export function NetworkTab() {
  const { homeId } = useHomeContext();
  const { data: cabinets = [], isLoading } = useLvCabinets(homeId);
  const { data: rooms = [] } = useRooms(homeId);
  const createCabinet = useCreateCabinet(homeId);
  const [detailCabinetId, setDetailCabinetId] = useState<string | null>(null);
  const detailCabinet = cabinets.find((c) => c.id === detailCabinetId) ?? null;
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newLocation, setNewLocation] = useState("");

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const cabinet = await createCabinet.mutateAsync({
      name: trimmed,
      location: newLocation.trim() || undefined,
    });
    setNewName("");
    setNewLocation("");
    setAddOpen(false);
    setDetailCabinetId(cabinet.id);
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
          {cabinets.length} {cabinets.length === 1 ? "cabinet" : "cabinets"}
        </p>
        <Sheet open={addOpen} onOpenChange={setAddOpen}>
          <SheetTrigger asChild>
            <Button variant="anchor" size="pill-sm">
              <MSym name="add" size={14} />
              Add cabinet
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Add a cabinet</SheetTitle>
            </SheetHeader>
            <form onSubmit={handleQuickAdd} className="mt-8 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="cabinet-name"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Cabinet name
                </label>
                <input
                  id="cabinet-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Main LV cabinet"
                  className={ghostInputClass}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="cabinet-location"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Location
                </label>
                <input
                  id="cabinet-location"
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g. Utility closet"
                  className={ghostInputClass}
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button
                  type="submit"
                  variant="anchor"
                  size="pill"
                  disabled={!newName.trim() || createCabinet.isPending}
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

      {cabinets.length === 0 ? (
        <KodamaCard className="p-8 text-center">
          <MSym name="dns" size={36} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No cabinets yet. Document your low-voltage cabinets and what cable runs terminate there.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
            Add your first cabinet
          </Button>
        </KodamaCard>
      ) : (
        <div className="space-y-2">
          {cabinets.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setDetailCabinetId(c.id)}
              className="w-full text-left"
            >
              <KodamaCard variant="flat" className={cn("p-4 transition-colors hover:bg-accent/40")}>
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-serif text-base text-foreground">{c.name}</div>
                    <div className="truncate text-[12px] text-muted-foreground">
                      {[
                        c.roomId ? rooms.find((r) => r.id === c.roomId)?.name : null,
                        c.location,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </div>
                  </div>
                  <MSym name="chevron_right" size={18} className="text-muted-foreground" />
                </div>
              </KodamaCard>
            </button>
          ))}
        </div>
      )}

      {detailCabinet && (
        <CabinetDetailSheet
          cabinet={detailCabinet}
          homeId={homeId}
          onClose={() => setDetailCabinetId(null)}
        />
      )}
    </div>
  );
}
