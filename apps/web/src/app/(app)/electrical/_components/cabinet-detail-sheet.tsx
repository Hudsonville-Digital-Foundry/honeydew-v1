"use client";

import type { CableType, LvCabinet, LvRun, Room } from "@honeydew/core";
import { CABLE_TYPES } from "@honeydew/core";
import {
  Button,
  ConfirmDialog,
  cn,
  Separator,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@honeydew/ui";
import { Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { EditableField } from "@/components/editable-field";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";
import {
  useCabinetRuns,
  useCreateRun,
  useDeleteCabinet,
  useDeleteRun,
  useRooms,
  useUpdateCabinet,
  useUpdateRun,
} from "@/lib/hooks";

const CABLE_TYPE_LABELS: Record<CableType, string> = {
  cat5e: "Cat 5e",
  cat6: "Cat 6",
  cat6a: "Cat 6a",
  cat7: "Cat 7",
  rg6: "RG-6 coax",
  rg11: "RG-11 coax",
  fiber_multimode: "Fiber (multimode)",
  fiber_singlemode: "Fiber (singlemode)",
  speaker_wire: "Speaker wire",
  hdmi: "HDMI",
  other: "Other",
};

function cableTypeTone(t: CableType): "primary" | "muted" {
  return t.startsWith("cat") || t.startsWith("fiber") ? "primary" : "muted";
}

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

type Props = {
  cabinet: LvCabinet;
  onClose: () => void;
  homeId: string;
};

export function CabinetDetailSheet({ cabinet, onClose, homeId }: Props) {
  const updateCabinet = useUpdateCabinet(homeId);
  const deleteCabinet = useDeleteCabinet(homeId);
  const { data: runs = [] } = useCabinetRuns(homeId, cabinet.id);
  const { data: rooms = [] } = useRooms(homeId);
  const createRun = useCreateRun(homeId);
  const updateRun = useUpdateRun(homeId);
  const deleteRun = useDeleteRun(homeId);

  const [editingRunId, setEditingRunId] = useState<string | null>(null);
  const [pending, setPending] = useState<{
    title: string;
    description?: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Add-run form state
  const [addLabel, setAddLabel] = useState("");
  const [addCableType, setAddCableType] = useState<CableType | "">("");
  const [addDestination, setAddDestination] = useState("");
  const [addRoomId, setAddRoomId] = useState("");
  const [addNotes, setAddNotes] = useState("");

  const sortedRuns = [...runs].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  async function handleAddRun(e: React.FormEvent) {
    e.preventDefault();
    const label = addLabel.trim();
    if (!label || !addCableType) return;
    await createRun.mutateAsync({
      cabinetId: cabinet.id,
      label,
      cableType: addCableType,
      destination: addDestination.trim() || undefined,
      roomId: addRoomId || undefined,
      notes: addNotes.trim() || undefined,
    });
    setAddLabel("");
    setAddCableType("");
    setAddDestination("");
    setAddRoomId("");
    setAddNotes("");
  }

  function handleDeleteCabinet() {
    setPending({
      title: "Delete cabinet?",
      description: `"${cabinet.name}" and all its runs will be removed.`,
      onConfirm: async () => {
        await deleteCabinet.mutateAsync(cabinet.id);
        onClose();
      },
    });
  }

  function handleCabinetPatch(patch: Partial<LvCabinet>) {
    updateCabinet.mutate({ id: cabinet.id, ...patch });
  }

  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>
              <EditableField
                value={cabinet.name}
                onSave={(v) => {
                  const trimmed = v.trim();
                  if (trimmed && trimmed !== cabinet.name) {
                    handleCabinetPatch({ name: trimmed });
                  }
                }}
                placeholder="Cabinet name"
                className="text-2xl font-light tracking-[-0.02em] text-foreground"
              />
            </SheetTitle>
            {(() => {
              const roomName = cabinet.roomId
                ? rooms.find((r) => r.id === cabinet.roomId)?.name
                : null;
              const parts = [roomName, cabinet.location].filter(Boolean);
              return parts.length > 0 ? (
                <p className="text-xs text-muted-foreground">{parts.join(" · ")}</p>
              ) : null;
            })()}
          </SheetHeader>

          <div className="mt-6 space-y-6">
            {/* Metadata */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <MetaField label="Room">
                <select
                  value={cabinet.roomId ?? ""}
                  onChange={(e) => handleCabinetPatch({ roomId: e.target.value || null })}
                  className={ghostInputClass}
                >
                  <option value="">—</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                      {r.floor ? ` (${r.floor})` : ""}
                    </option>
                  ))}
                </select>
              </MetaField>

              <MetaField label="Location">
                <EditableField
                  value={cabinet.location}
                  onSave={(v) => handleCabinetPatch({ location: v.trim() || null })}
                  placeholder="e.g. Utility closet"
                />
              </MetaField>

              <div className="col-span-2">
                <MetaField label="Notes">
                  <EditableField
                    value={cabinet.notes}
                    onSave={(v) => handleCabinetPatch({ notes: v.trim() || null })}
                    placeholder="Anything worth remembering."
                    type="textarea"
                  />
                </MetaField>
              </div>
            </div>

            <Separator />

            {/* Runs */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <MSym name="cable" size={18} className="text-muted-foreground" />
                <h3 className="font-serif text-base text-foreground">
                  Runs <span className="text-muted-foreground">· {sortedRuns.length}</span>
                </h3>
              </div>

              {sortedRuns.length === 0 ? (
                <p className="text-sm text-muted-foreground">No runs yet. Add one below.</p>
              ) : (
                <div className="divide-y divide-border/30 rounded-md border border-border/30">
                  {sortedRuns.map((r) => (
                    <RunRow
                      key={r.id}
                      run={r}
                      rooms={rooms}
                      editing={editingRunId === r.id}
                      onEdit={() => setEditingRunId(r.id)}
                      onCancelEdit={() => setEditingRunId(null)}
                      onSave={async (patch) => {
                        await updateRun.mutateAsync({
                          cabinetId: cabinet.id,
                          id: r.id,
                          ...patch,
                        });
                        setEditingRunId(null);
                      }}
                      onDelete={() => {
                        setPending({
                          title: "Delete run?",
                          description: `"${r.label}" will be removed from the cabinet.`,
                          onConfirm: async () => {
                            await deleteRun.mutateAsync({ cabinetId: cabinet.id, id: r.id });
                          },
                        });
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Add-run form */}
              <form
                onSubmit={handleAddRun}
                className="rounded-md border border-dashed border-border/40 p-3"
              >
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Add a run
                </p>
                <div className="grid grid-cols-6 gap-2">
                  <input
                    type="text"
                    value={addLabel}
                    onChange={(e) => setAddLabel(e.target.value)}
                    placeholder="Label *"
                    required
                    className={cn(ghostInputClass, "col-span-2")}
                  />
                  <select
                    value={addCableType}
                    onChange={(e) => setAddCableType(e.target.value as CableType | "")}
                    required
                    className={cn(ghostInputClass, "col-span-2")}
                  >
                    <option value="">Cable type *</option>
                    {CABLE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {CABLE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={addDestination}
                    onChange={(e) => setAddDestination(e.target.value)}
                    placeholder="Destination"
                    className={cn(ghostInputClass, "col-span-2")}
                  />
                </div>
                <div className="mt-2 grid grid-cols-6 gap-2">
                  <select
                    value={addRoomId}
                    onChange={(e) => setAddRoomId(e.target.value)}
                    className={cn(ghostInputClass, "col-span-2")}
                  >
                    <option value="">— None —</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={addNotes}
                    onChange={(e) => setAddNotes(e.target.value)}
                    placeholder="Notes"
                    className={cn(ghostInputClass, "col-span-3")}
                  />
                  <div className="col-span-1 flex items-end justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      variant="anchor"
                      disabled={!addLabel.trim() || !addCableType || createRun.isPending}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </form>
            </div>

            <Separator />

            {/* Footer */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleDeleteCabinet}
                disabled={deleteCabinet.isPending}
                className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete cabinet
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.title ?? ""}
        description={pending?.description}
        onConfirm={async () => {
          await pending?.onConfirm();
        }}
      />
    </>
  );
}

function MetaField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

type RunPatch = {
  label?: string;
  cableType?: CableType;
  destination?: string;
  roomId?: string | null;
  notes?: string;
};

function RunRow({
  run,
  rooms,
  editing,
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
}: {
  run: LvRun;
  rooms: Room[];
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (patch: RunPatch) => Promise<void>;
  onDelete: () => void;
}) {
  const [label, setLabel] = useState(run.label);
  const [cableType, setCableType] = useState<CableType>(run.cableType);
  const [destination, setDestination] = useState(run.destination ?? "");
  const [roomId, setRoomId] = useState(run.roomId ?? "");
  const [notes, setNotes] = useState(run.notes ?? "");

  if (editing) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const trimmedLabel = label.trim();
          if (!trimmedLabel) return;
          await onSave({
            label: trimmedLabel,
            cableType,
            destination: destination.trim() || undefined,
            roomId: roomId || null,
            notes: notes.trim() || undefined,
          });
        }}
        className="space-y-2 bg-muted/20 p-3"
      >
        <div className="grid grid-cols-6 gap-2">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label *"
            required
            className={cn(ghostInputClass, "col-span-2")}
          />
          <select
            value={cableType}
            onChange={(e) => setCableType(e.target.value as CableType)}
            className={cn(ghostInputClass, "col-span-2")}
          >
            {CABLE_TYPES.map((t) => (
              <option key={t} value={t}>
                {CABLE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Destination"
            className={cn(ghostInputClass, "col-span-2")}
          />
        </div>
        <div className="grid grid-cols-6 gap-2">
          <select
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className={cn(ghostInputClass, "col-span-2")}
          >
            <option value="">— None —</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes"
            className={cn(ghostInputClass, "col-span-3")}
          />
          <div className="col-span-1 flex items-end justify-end gap-2">
            <Button type="submit" size="sm" variant="anchor" disabled={!label.trim()}>
              Save
            </Button>
            <Button type="button" size="sm" variant="whisper" onClick={onCancelEdit}>
              Cancel
            </Button>
          </div>
        </div>
      </form>
    );
  }

  const roomName = run.roomId ? rooms.find((r) => r.id === run.roomId)?.name : null;

  return (
    <div className="group flex items-center gap-3 px-3 py-2 text-sm">
      <div className="min-w-0 flex-1 truncate text-foreground">{run.label}</div>
      <div className="shrink-0">
        <DesignTag tone={cableTypeTone(run.cableType)}>
          {CABLE_TYPE_LABELS[run.cableType]}
        </DesignTag>
      </div>
      <div className="hidden w-28 shrink-0 truncate text-[11px] text-muted-foreground sm:block">
        {run.destination ?? "—"}
      </div>
      <div className="hidden w-24 shrink-0 truncate text-[11px] text-muted-foreground sm:block">
        {roomName ?? ""}
      </div>
      <div className="hidden min-w-0 flex-1 truncate text-[11px] text-muted-foreground md:block">
        {run.notes ?? ""}
      </div>
      <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
        <button
          type="button"
          onClick={onEdit}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Edit run"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="text-muted-foreground hover:text-destructive"
          aria-label="Delete run"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
