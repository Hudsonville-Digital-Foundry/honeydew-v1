"use client";

import type { ControlPlatform, ControlSystem } from "@honeydew/core";
import { CONTROL_PLATFORMS } from "@honeydew/core";
import {
  Button,
  ConfirmDialog,
  cn,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
} from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { EditableField } from "@/components/editable-field";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";
import {
  useContractors,
  useControlSystems,
  useCreateControlSystem,
  useDeleteControlSystem,
  useUpdateControlSystem,
} from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { KeypadsSection } from "./keypads-section";

const PLATFORM_LABELS: Record<ControlPlatform, string> = {
  control4: "Control4",
  loxone: "Loxone",
  crestron: "Crestron",
  savant: "Savant",
  elan: "ELAN",
  home_assistant: "Home Assistant",
  homey: "Homey",
  other: "Other",
};

function platformTone(p: ControlPlatform): "primary" | "muted" {
  return p === "other" ? "muted" : "primary";
}

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

const SKELETON_KEYS = ["s1", "s2"] as const;

export function ControlTab() {
  const { homeId } = useHomeContext();
  const { data: systems = [], isLoading } = useControlSystems(homeId);
  const { data: contractors = [] } = useContractors(homeId);
  const createSystem = useCreateControlSystem(homeId);
  const updateSystem = useUpdateControlSystem(homeId);
  const deleteSystem = useDeleteControlSystem(homeId);

  const [addOpen, setAddOpen] = useState(false);
  const [pending, setPending] = useState<{
    title: string;
    description?: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [newPlatform, setNewPlatform] = useState<ControlPlatform | "">("");
  const [newHubLocation, setNewHubLocation] = useState("");
  const [newHubModel, setNewHubModel] = useState("");
  const [newNotes, setNewNotes] = useState("");

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newPlatform) return;
    await createSystem.mutateAsync({
      platform: newPlatform,
      hubLocation: newHubLocation.trim() || undefined,
      hubModel: newHubModel.trim() || undefined,
      notes: newNotes.trim() || undefined,
    });
    setNewPlatform("");
    setNewHubLocation("");
    setNewHubModel("");
    setNewNotes("");
    setAddOpen(false);
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {SKELETON_KEYS.map((k) => (
          <Skeleton key={k} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {systems.length} {systems.length === 1 ? "system" : "systems"}
        </p>
        <Sheet open={addOpen} onOpenChange={setAddOpen}>
          <SheetTrigger asChild>
            <Button variant="anchor" size="pill-sm">
              <MSym name="add" size={14} />
              Add system
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Add a control system</SheetTitle>
            </SheetHeader>
            <form onSubmit={handleQuickAdd} className="mt-8 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="control-platform"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Platform
                </label>
                <select
                  id="control-platform"
                  value={newPlatform}
                  onChange={(e) => setNewPlatform(e.target.value as ControlPlatform | "")}
                  required
                  className={ghostInputClass}
                >
                  <option value="">— Select platform —</option>
                  {CONTROL_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {PLATFORM_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="control-hub-location"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Hub location
                </label>
                <input
                  id="control-hub-location"
                  type="text"
                  value={newHubLocation}
                  onChange={(e) => setNewHubLocation(e.target.value)}
                  placeholder="e.g. Utility closet"
                  className={ghostInputClass}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="control-hub-model"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Hub model
                </label>
                <input
                  id="control-hub-model"
                  type="text"
                  value={newHubModel}
                  onChange={(e) => setNewHubModel(e.target.value)}
                  placeholder="e.g. Miniserver Gen 2"
                  className={ghostInputClass}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="control-notes"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Notes
                </label>
                <input
                  id="control-notes"
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Optional"
                  className={ghostInputClass}
                />
              </div>
              <div className="flex gap-3 pt-4">
                <Button
                  type="submit"
                  variant="anchor"
                  size="pill"
                  disabled={!newPlatform || createSystem.isPending}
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

      {systems.length === 0 ? (
        <KodamaCard className="p-8 text-center">
          <MSym name="settings_remote" size={36} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No control systems yet. Document your smart home brain so the next person finds it.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
            Add your first system
          </Button>
        </KodamaCard>
      ) : (
        <div className="space-y-3">
          {systems.map((s) => {
            const contractor = s.contractorId
              ? contractors.find((c) => c.id === s.contractorId)
              : null;
            return (
              <KodamaCard key={s.id} className="p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <DesignTag tone={platformTone(s.platform)}>
                    {PLATFORM_LABELS[s.platform]}
                  </DesignTag>
                  <button
                    type="button"
                    onClick={() => {
                      setPending({
                        title: `Delete ${PLATFORM_LABELS[s.platform]} system?`,
                        description: "This can't be undone.",
                        onConfirm: async () => {
                          await deleteSystem.mutateAsync(s.id);
                        },
                      });
                    }}
                    disabled={deleteSystem.isPending}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-destructive"
                    aria-label="Delete system"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                  <MetaField label="Hub location">
                    <EditableField
                      value={s.hubLocation}
                      onSave={(v) =>
                        updateSystem.mutate({ id: s.id, hubLocation: v.trim() || undefined })
                      }
                      placeholder="e.g. Utility closet"
                    />
                  </MetaField>
                  <MetaField label="Hub model">
                    <EditableField
                      value={s.hubModel}
                      onSave={(v) =>
                        updateSystem.mutate({ id: s.id, hubModel: v.trim() || undefined })
                      }
                      placeholder="e.g. Miniserver Gen 2"
                    />
                  </MetaField>
                  {contractor && (
                    <div className="col-span-2">
                      <MetaField label="Contractor">
                        <span className="text-sm text-foreground">{contractor.name}</span>
                      </MetaField>
                    </div>
                  )}
                  <div className="col-span-2">
                    <MetaField label="Notes">
                      <EditableField
                        value={s.notes}
                        onSave={(v) =>
                          updateSystem.mutate({ id: s.id, notes: v.trim() || undefined })
                        }
                        placeholder="Anything worth remembering."
                        type="textarea"
                      />
                    </MetaField>
                  </div>
                </div>
                <div className="mt-5 border-t border-border/30 pt-4">
                  <KeypadsSection controlSystemId={s.id} />
                </div>
              </KodamaCard>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.title ?? ""}
        description={pending?.description}
        onConfirm={async () => {
          await pending?.onConfirm();
        }}
      />
    </div>
  );
}

function MetaField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1")}>
      <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

// Re-export for clarity (not needed at runtime but keeps unused-import linter happy if needed).
export type { ControlSystem };
