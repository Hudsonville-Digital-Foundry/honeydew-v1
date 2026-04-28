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
import { useCreatePanel, usePanels, useRooms } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { PanelDetailSheet } from "./panel-detail-sheet";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

const SKELETON_KEYS = ["s1", "s2", "s3"] as const;

export function PanelsTab() {
  const { homeId } = useHomeContext();
  const { data: panels = [], isLoading } = usePanels(homeId);
  const { data: rooms = [] } = useRooms(homeId);
  const createPanel = useCreatePanel(homeId);
  const [detailPanelId, setDetailPanelId] = useState<string | null>(null);
  const detailPanel = panels.find((p) => p.id === detailPanelId) ?? null;
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const panel = await createPanel.mutateAsync({ name: trimmed });
    setNewName("");
    setAddOpen(false);
    setDetailPanelId(panel.id);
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
          {panels.length} {panels.length === 1 ? "panel" : "panels"}
        </p>
        <Sheet open={addOpen} onOpenChange={setAddOpen}>
          <SheetTrigger asChild>
            <Button variant="anchor" size="pill-sm">
              <MSym name="add" size={14} />
              Add panel
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Add a panel</SheetTitle>
            </SheetHeader>
            <form onSubmit={handleQuickAdd} className="mt-8 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="panel-name"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Panel name
                </label>
                <input
                  id="panel-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Main panel"
                  className={ghostInputClass}
                  autoFocus
                  required
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button
                  type="submit"
                  variant="anchor"
                  size="pill"
                  disabled={!newName.trim() || createPanel.isPending}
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

      {panels.length === 0 ? (
        <KodamaCard className="p-8 text-center">
          <MSym name="electric_bolt" size={36} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No panels yet. Document your main panel and any sub-panels so you can find the right
            breaker when something trips.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
            Add your first panel
          </Button>
        </KodamaCard>
      ) : (
        <div className="space-y-2">
          {panels.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setDetailPanelId(p.id)}
              className="w-full text-left"
            >
              <KodamaCard variant="flat" className={cn("p-4 transition-colors hover:bg-accent/40")}>
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-serif text-base text-foreground">{p.name}</div>
                    <div className="truncate text-[12px] text-muted-foreground">
                      {[
                        p.roomId ? rooms.find((r) => r.id === p.roomId)?.name : null,
                        p.location,
                        p.panelType ? p.panelType.replace("_", " ") : null,
                        p.serviceSize ? `${p.serviceSize}A service` : null,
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

      {detailPanel && (
        <PanelDetailSheet
          panel={detailPanel}
          homeId={homeId}
          onClose={() => setDetailPanelId(null)}
        />
      )}
    </div>
  );
}
