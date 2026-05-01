"use client";

import type {
  BreakerPoles,
  BreakerType,
  ElectricalCircuit,
  ElectricalPanel,
  PanelType,
} from "@honeydew/core";
import { BREAKER_POLES, BREAKER_TYPES, PANEL_TYPES } from "@honeydew/core";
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
import { GripVertical, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { EditableField } from "@/components/editable-field";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";
import {
  useCreateCircuit,
  useDeleteCircuit,
  useDeletePanel,
  usePanelCircuits,
  useRooms,
  useUpdateCircuit,
  useUpdatePanel,
} from "@/lib/hooks";
import { toastError } from "@/lib/toasts";
import { PanelLayout } from "./panel-layout";

const PANEL_TYPE_LABELS: Record<PanelType, string> = {
  main: "Main",
  subpanel: "Subpanel",
  transfer_switch: "Transfer switch",
  other: "Other",
};

const BREAKER_TYPE_LABELS: Record<BreakerType, string> = {
  standard: "Standard",
  gfci: "GFCI",
  afci: "AFCI",
  dual_function: "Dual-function",
  tandem: "Tandem",
  other: "Other",
};

const POLES_LABELS: Record<BreakerPoles, string> = {
  single: "Single",
  double: "Double",
  triple: "Triple",
};

const PROTECTED_BREAKER_TYPES: BreakerType[] = ["gfci", "afci", "dual_function"];

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

type Props = {
  panel: ElectricalPanel;
  onClose: () => void;
  homeId: string;
};

function toDateInputValue(d: Date | null): string {
  if (!d) return "";
  const date = new Date(d);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function PanelDetailSheet({ panel, onClose, homeId }: Props) {
  const updatePanel = useUpdatePanel(homeId);
  const deletePanel = useDeletePanel(homeId);
  const { data: rooms = [] } = useRooms(homeId);
  const { data: circuits = [] } = usePanelCircuits(homeId, panel.id);
  const createCircuit = useCreateCircuit(homeId);
  const updateCircuit = useUpdateCircuit(homeId);
  const deleteCircuit = useDeleteCircuit(homeId);

  const [editingCircuitId, setEditingCircuitId] = useState<string | null>(null);
  const [circuitView, setCircuitView] = useState<"list" | "layout">("list");
  const [pending, setPending] = useState<{
    title: string;
    description?: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Add-circuit form state
  const [addLabel, setAddLabel] = useState("");
  const [addSlot, setAddSlot] = useState("");
  const [addBreakerSize, setAddBreakerSize] = useState("");
  const [addBreakerType, setAddBreakerType] = useState<BreakerType | "">("");
  const [addPoles, setAddPoles] = useState<BreakerPoles | "">("");
  const [addNotes, setAddNotes] = useState("");
  const [addRoomIds, setAddRoomIds] = useState<string[]>([]);

  const sortedCircuits = [...circuits].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  const subtitleParts = [
    panel.panelType ? PANEL_TYPE_LABELS[panel.panelType] : null,
    panel.serviceSize ? `${panel.serviceSize}A` : null,
    [panel.manufacturer, panel.modelNumber].filter(Boolean).join(" ") || null,
  ].filter(Boolean);

  async function handleAddCircuit(e: React.FormEvent) {
    e.preventDefault();
    const label = addLabel.trim();
    if (!label) return;
    const breakerSize = addBreakerSize.trim() ? Number(addBreakerSize) : undefined;
    await createCircuit.mutateAsync({
      panelId: panel.id,
      label,
      slotNumber: addSlot.trim() || undefined,
      breakerSize: Number.isFinite(breakerSize) ? breakerSize : undefined,
      breakerType: addBreakerType || undefined,
      poles: addPoles || undefined,
      notes: addNotes.trim() || undefined,
      roomIds: addRoomIds.length > 0 ? addRoomIds : undefined,
    });
    setAddLabel("");
    setAddSlot("");
    setAddBreakerSize("");
    setAddBreakerType("");
    setAddPoles("");
    setAddNotes("");
    setAddRoomIds([]);
  }

  function handleDeletePanel() {
    setPending({
      title: "Delete panel?",
      description: `"${panel.name}" and all its circuits will be removed.`,
      onConfirm: async () => {
        await deletePanel.mutateAsync(panel.id);
        onClose();
      },
    });
  }

  function handlePanelPatch(patch: Partial<ElectricalPanel>) {
    updatePanel.mutate({ id: panel.id, ...patch });
  }

  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>
              <EditableField
                value={panel.name}
                onSave={(v) => {
                  const trimmed = v.trim();
                  if (trimmed && trimmed !== panel.name) {
                    handlePanelPatch({ name: trimmed });
                  }
                }}
                placeholder="Panel name"
                className="text-2xl font-light tracking-[-0.02em] text-foreground"
              />
            </SheetTitle>
            {subtitleParts.length > 0 && (
              <p className="text-xs text-muted-foreground">{subtitleParts.join(" · ")}</p>
            )}
          </SheetHeader>

          <div className="mt-6 space-y-6">
            {/* Metadata */}
            <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              <MetaField label="Room">
                <select
                  value={panel.roomId ?? ""}
                  onChange={(e) => handlePanelPatch({ roomId: e.target.value || null })}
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
                  value={panel.location}
                  onSave={(v) => handlePanelPatch({ location: v.trim() || null })}
                  placeholder="e.g. North wall"
                />
              </MetaField>

              <MetaField label="Panel type">
                <select
                  value={panel.panelType ?? ""}
                  onChange={(e) =>
                    handlePanelPatch({ panelType: (e.target.value as PanelType) || null })
                  }
                  className={ghostInputClass}
                >
                  <option value="">—</option>
                  {PANEL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {PANEL_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </MetaField>

              <MetaField label="Service size (A)">
                <EditableField
                  value={panel.serviceSize != null ? String(panel.serviceSize) : null}
                  onSave={(v) => {
                    const trimmed = v.trim();
                    if (!trimmed) {
                      handlePanelPatch({ serviceSize: null });
                      return;
                    }
                    const n = Number(trimmed);
                    if (Number.isFinite(n)) {
                      handlePanelPatch({ serviceSize: n });
                    }
                  }}
                  placeholder="e.g. 200"
                />
              </MetaField>

              <MetaField label="Slot count">
                <EditableField
                  value={panel.slotCount != null ? String(panel.slotCount) : null}
                  onSave={(v) => {
                    const trimmed = v.trim();
                    if (!trimmed) {
                      handlePanelPatch({ slotCount: null });
                      return;
                    }
                    const n = Number(trimmed);
                    if (Number.isFinite(n) && n > 0 && n <= 200) {
                      handlePanelPatch({ slotCount: Math.round(n) });
                    }
                  }}
                  placeholder="e.g. 40 (auto if blank)"
                />
              </MetaField>

              <MetaField label="Manufacturer">
                <EditableField
                  value={panel.manufacturer}
                  onSave={(v) => handlePanelPatch({ manufacturer: v.trim() || null })}
                  placeholder="e.g. Square D"
                />
              </MetaField>

              <MetaField label="Model number">
                <EditableField
                  value={panel.modelNumber}
                  onSave={(v) => handlePanelPatch({ modelNumber: v.trim() || null })}
                  placeholder="e.g. QO140M200"
                />
              </MetaField>

              <MetaField label="Install date">
                <EditableField
                  value={toDateInputValue(panel.installDate) || null}
                  onSave={(v) => {
                    const trimmed = v.trim();
                    if (!trimmed) {
                      handlePanelPatch({ installDate: null });
                      return;
                    }
                    const parsed = new Date(trimmed);
                    if (!Number.isNaN(parsed.getTime())) {
                      handlePanelPatch({ installDate: parsed });
                    }
                  }}
                  placeholder="YYYY-MM-DD"
                  type="date"
                />
              </MetaField>

              <div className="sm:col-span-2">
                <MetaField label="Notes">
                  <EditableField
                    value={panel.notes}
                    onSave={(v) => handlePanelPatch({ notes: v.trim() || null })}
                    placeholder="Anything worth remembering."
                    type="textarea"
                  />
                </MetaField>
              </div>
            </div>

            <Separator />

            {/* Circuits */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <MSym name="bolt" size={18} className="text-muted-foreground" />
                <h3 className="font-serif text-base text-foreground">
                  Circuits <span className="text-muted-foreground">· {sortedCircuits.length}</span>
                </h3>
                <div className="ml-auto hidden items-center rounded-md border border-border/40 p-0.5 text-xs sm:flex">
                  <button
                    type="button"
                    onClick={() => setCircuitView("list")}
                    className={cn(
                      "rounded px-3 py-1 transition-colors",
                      circuitView === "list"
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    List
                  </button>
                  <button
                    type="button"
                    onClick={() => setCircuitView("layout")}
                    className={cn(
                      "rounded px-3 py-1 transition-colors",
                      circuitView === "layout"
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Layout
                  </button>
                </div>
              </div>

              {sortedCircuits.length === 0 ? (
                <p className="text-sm text-muted-foreground">No circuits yet. Add one below.</p>
              ) : circuitView === "layout" ? (
                <PanelLayout
                  circuits={sortedCircuits}
                  slotCount={panel.slotCount ?? undefined}
                  onCircuitClick={(c) => {
                    setCircuitView("list");
                    setEditingCircuitId(c.id);
                  }}
                />
              ) : (
                <CircuitList
                  circuits={sortedCircuits}
                  rooms={rooms}
                  editingCircuitId={editingCircuitId}
                  onEdit={(c) => setEditingCircuitId(c.id)}
                  onCancelEdit={() => setEditingCircuitId(null)}
                  onSave={async (c, patch) => {
                    await updateCircuit.mutateAsync({
                      panelId: panel.id,
                      id: c.id,
                      ...patch,
                    });
                    setEditingCircuitId(null);
                  }}
                  onDelete={(c) => {
                    setPending({
                      title: "Delete circuit?",
                      description: `"${c.label}" will be removed from the panel.`,
                      onConfirm: async () => {
                        await deleteCircuit.mutateAsync({ panelId: panel.id, id: c.id });
                      },
                    });
                  }}
                  onReorder={async (newOrder) => {
                    // Persist whichever sortOrder values changed in parallel
                    // — D1 has no transaction benefit from serializing.
                    // If any PATCH fails, surface the error so the optimistic
                    // state can roll back; partial application is worse than
                    // none.
                    const patches = newOrder
                      .map((c, i) => (c.sortOrder !== i ? { id: c.id, sortOrder: i } : null))
                      .filter((p): p is { id: string; sortOrder: number } => p !== null);
                    if (patches.length === 0) return;
                    const results = await Promise.allSettled(
                      patches.map((p) =>
                        updateCircuit.mutateAsync({
                          panelId: panel.id,
                          id: p.id,
                          sortOrder: p.sortOrder,
                        }),
                      ),
                    );
                    const firstFailure = results.find((r) => r.status === "rejected");
                    if (firstFailure) {
                      throw firstFailure.status === "rejected" ? firstFailure.reason : null;
                    }
                  }}
                />
              )}

              {/* Add-circuit form */}
              <form
                onSubmit={handleAddCircuit}
                className="rounded-md border border-dashed border-border/40 p-3"
              >
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Add a circuit
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  <input
                    type="text"
                    value={addSlot}
                    onChange={(e) => setAddSlot(e.target.value)}
                    placeholder="Slot"
                    className={cn(ghostInputClass, "sm:col-span-1")}
                  />
                  <input
                    type="number"
                    value={addBreakerSize}
                    onChange={(e) => setAddBreakerSize(e.target.value)}
                    placeholder="Amps"
                    className={cn(ghostInputClass, "sm:col-span-1")}
                  />
                  <input
                    type="text"
                    value={addLabel}
                    onChange={(e) => setAddLabel(e.target.value)}
                    placeholder="Label *"
                    required
                    className={cn(ghostInputClass, "col-span-2 sm:col-span-2")}
                  />
                  <select
                    value={addBreakerType}
                    onChange={(e) => setAddBreakerType(e.target.value as BreakerType | "")}
                    className={cn(ghostInputClass, "sm:col-span-1")}
                  >
                    <option value="">Type</option>
                    {BREAKER_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {BREAKER_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={addPoles}
                    onChange={(e) => setAddPoles(e.target.value as BreakerPoles | "")}
                    className={cn(ghostInputClass, "sm:col-span-1")}
                  >
                    <option value="">Poles</option>
                    {BREAKER_POLES.map((p) => (
                      <option key={p} value={p}>
                        {POLES_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-2 flex items-end gap-2">
                  <input
                    type="text"
                    value={addNotes}
                    onChange={(e) => setAddNotes(e.target.value)}
                    placeholder="Notes"
                    className={cn(ghostInputClass, "flex-1")}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="anchor"
                    disabled={!addLabel.trim() || createCircuit.isPending}
                  >
                    Add
                  </Button>
                </div>
                {rooms.length > 0 && (
                  <div className="mt-2">
                    <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Rooms served
                    </p>
                    <RoomChips
                      rooms={rooms}
                      selectedIds={addRoomIds}
                      onToggle={(rid) =>
                        setAddRoomIds((cur) =>
                          cur.includes(rid) ? cur.filter((x) => x !== rid) : [...cur, rid],
                        )
                      }
                    />
                  </div>
                )}
              </form>
            </div>

            <Separator />

            {/* Footer */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleDeletePanel}
                disabled={deletePanel.isPending}
                className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete panel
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

function RoomChips({
  rooms,
  selectedIds,
  onToggle,
}: {
  rooms: { id: string; name: string }[];
  selectedIds: string[];
  onToggle: (roomId: string) => void;
}) {
  const selected = new Set(selectedIds);
  return (
    <div className="flex flex-wrap gap-1.5">
      {rooms.map((r) => {
        const isSelected = selected.has(r.id);
        return (
          <button
            key={r.id}
            type="button"
            onClick={() => onToggle(r.id)}
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-[11px] transition-colors",
              isSelected
                ? "border-primary/60 bg-primary/15 text-foreground"
                : "border-border/40 bg-background/60 text-muted-foreground hover:bg-accent/40",
            )}
          >
            {r.name}
          </button>
        );
      })}
    </div>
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

type CircuitPatch = {
  label?: string;
  slotNumber?: string;
  breakerSize?: number;
  breakerType?: BreakerType;
  poles?: BreakerPoles;
  notes?: string;
  roomIds?: string[];
};

/**
 * Wrapper that owns drag state for the circuit list. Native HTML5 DnD —
 * no library — keeps the bundle lean for what is realistically a 1-2-step
 * reorder operation (most edits don't need to move a row across 30 slots).
 */
function CircuitList({
  circuits,
  rooms,
  editingCircuitId,
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
  onReorder,
}: {
  circuits: ElectricalCircuit[];
  rooms: { id: string; name: string }[];
  editingCircuitId: string | null;
  onEdit: (c: ElectricalCircuit) => void;
  onCancelEdit: () => void;
  onSave: (c: ElectricalCircuit, patch: CircuitPatch) => Promise<void>;
  onDelete: (c: ElectricalCircuit) => void;
  onReorder: (newOrder: ElectricalCircuit[]) => Promise<void>;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  // Local copy lets the row positions update immediately while the
  // server-side PATCHes complete in the background.
  const [optimistic, setOptimistic] = useState<ElectricalCircuit[] | null>(null);

  const ordered = optimistic ?? circuits;

  function handleDrop(targetId: string) {
    if (!draggingId || draggingId === targetId) {
      setDraggingId(null);
      setDropTargetId(null);
      return;
    }
    const fromIdx = ordered.findIndex((c) => c.id === draggingId);
    const toIdx = ordered.findIndex((c) => c.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...ordered];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setOptimistic(next);
    setDraggingId(null);
    setDropTargetId(null);
    onReorder(next)
      .then(() => {
        // Server caught up — drop the optimistic copy and let React Query's
        // refetched values render.
        setOptimistic(null);
      })
      .catch((err) => {
        // Roll back: drop the optimistic state so the row order falls back to
        // the prop-driven `circuits` array (which React Query will refetch
        // to reflect whichever server-side writes did succeed).
        const message = err instanceof Error ? err.message : "Couldn't save the new order.";
        toastError("Couldn't reorder circuits", new Error(message));
        setOptimistic(null);
      });
  }

  return (
    <div className="divide-y divide-border/30 rounded-md border border-border/30">
      {ordered.map((c) => (
        <CircuitRow
          key={c.id}
          circuit={c}
          rooms={rooms}
          editing={editingCircuitId === c.id}
          dragging={draggingId === c.id}
          dropTarget={dropTargetId === c.id && draggingId !== null && draggingId !== c.id}
          onDragStart={() => setDraggingId(c.id)}
          onDragOver={(e) => {
            if (draggingId && draggingId !== c.id) {
              e.preventDefault();
              setDropTargetId(c.id);
            }
          }}
          onDrop={() => handleDrop(c.id)}
          onDragEnd={() => {
            setDraggingId(null);
            setDropTargetId(null);
          }}
          onEdit={() => onEdit(c)}
          onCancelEdit={onCancelEdit}
          onSave={(patch) => onSave(c, patch)}
          onDelete={() => onDelete(c)}
        />
      ))}
    </div>
  );
}

function CircuitRow({
  circuit,
  rooms,
  editing,
  dragging,
  dropTarget,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
}: {
  circuit: ElectricalCircuit;
  rooms: { id: string; name: string }[];
  editing: boolean;
  dragging?: boolean;
  dropTarget?: boolean;
  onDragStart?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: () => void;
  onDragEnd?: () => void;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (patch: CircuitPatch) => Promise<void>;
  onDelete: () => void;
}) {
  const [slot, setSlot] = useState(circuit.slotNumber ?? "");
  const [label, setLabel] = useState(circuit.label);
  const [breakerSize, setBreakerSize] = useState(
    circuit.breakerSize != null ? String(circuit.breakerSize) : "",
  );
  const [breakerType, setBreakerType] = useState<BreakerType | "">(circuit.breakerType ?? "");
  const [poles, setPoles] = useState<BreakerPoles | "">(circuit.poles ?? "");
  const [notes, setNotes] = useState(circuit.notes ?? "");
  const [roomIds, setRoomIds] = useState<string[]>(circuit.roomIds);

  if (editing) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const trimmedLabel = label.trim();
          if (!trimmedLabel) return;
          const sizeNum = breakerSize.trim() ? Number(breakerSize) : undefined;
          await onSave({
            label: trimmedLabel,
            slotNumber: slot.trim() || undefined,
            breakerSize: Number.isFinite(sizeNum) ? sizeNum : undefined,
            breakerType: breakerType || undefined,
            poles: poles || undefined,
            notes: notes.trim() || undefined,
            roomIds,
          });
        }}
        className="space-y-2 bg-muted/20 p-3"
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
          <input
            type="text"
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
            placeholder="Slot"
            className={cn(ghostInputClass, "sm:col-span-1")}
          />
          <input
            type="number"
            value={breakerSize}
            onChange={(e) => setBreakerSize(e.target.value)}
            placeholder="Amps"
            className={cn(ghostInputClass, "sm:col-span-1")}
          />
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label *"
            required
            className={cn(ghostInputClass, "col-span-2 sm:col-span-2")}
          />
          <select
            value={breakerType}
            onChange={(e) => setBreakerType(e.target.value as BreakerType | "")}
            className={cn(ghostInputClass, "sm:col-span-1")}
          >
            <option value="">Type</option>
            {BREAKER_TYPES.map((t) => (
              <option key={t} value={t}>
                {BREAKER_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <select
            value={poles}
            onChange={(e) => setPoles(e.target.value as BreakerPoles | "")}
            className={cn(ghostInputClass, "sm:col-span-1")}
          >
            <option value="">Poles</option>
            {BREAKER_POLES.map((p) => (
              <option key={p} value={p}>
                {POLES_LABELS[p]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes"
            className={cn(ghostInputClass, "flex-1")}
          />
          <Button type="submit" size="sm" variant="anchor" disabled={!label.trim()}>
            Save
          </Button>
          <Button type="button" size="sm" variant="whisper" onClick={onCancelEdit}>
            Cancel
          </Button>
        </div>
        {rooms.length > 0 && (
          <div>
            <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Rooms served
            </p>
            <RoomChips
              rooms={rooms}
              selectedIds={roomIds}
              onToggle={(rid) =>
                setRoomIds((cur) =>
                  cur.includes(rid) ? cur.filter((x) => x !== rid) : [...cur, rid],
                )
              }
            />
          </div>
        )}
      </form>
    );
  }

  const tone =
    circuit.breakerType && PROTECTED_BREAKER_TYPES.includes(circuit.breakerType)
      ? "primary"
      : "muted";

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: row-level drag handlers — keyboard reorder is a documented future enhancement
    <div
      className={cn(
        "group flex items-center gap-3 px-3 py-2 text-sm transition-colors",
        dragging && "opacity-40",
        dropTarget && "bg-accent/40",
      )}
      draggable={!editing}
      onDragStart={(e) => {
        if (editing) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = "move";
        onDragStart?.();
      }}
      onDragOver={onDragOver}
      onDrop={(e) => {
        e.preventDefault();
        onDrop?.();
      }}
      onDragEnd={onDragEnd}
    >
      <button
        type="button"
        aria-label="Drag to reorder"
        className="-ml-1 shrink-0 cursor-grab text-muted-foreground/40 hover:text-muted-foreground active:cursor-grabbing"
        // The handle is a button for keyboard accessibility, but DnD is mouse-
        // driven for now. Keyboard reorder via arrow keys is a future
        // enhancement (DVFLW-312 follow-up).
        onClick={(e) => e.preventDefault()}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <div className="w-10 shrink-0 font-mono text-[11px] text-muted-foreground">
        {circuit.slotNumber ?? "—"}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-foreground">{circuit.label}</div>
        {circuit.roomIds.length > 0 && (
          <div className="mt-0.5 flex flex-wrap gap-1">
            {circuit.roomIds
              .map((id) => rooms.find((r) => r.id === id))
              .filter((r): r is { id: string; name: string } => Boolean(r))
              .map((r) => (
                <span
                  key={r.id}
                  className="rounded-full border border-border/40 bg-background/40 px-1.5 py-px text-[10px] text-muted-foreground"
                >
                  {r.name}
                </span>
              ))}
          </div>
        )}
      </div>
      <div className="shrink-0">
        {circuit.breakerSize || circuit.breakerType ? (
          <DesignTag tone={tone}>
            {circuit.breakerSize ? `${circuit.breakerSize}A` : ""}
            {circuit.breakerSize && circuit.breakerType ? " " : ""}
            {circuit.breakerType ? BREAKER_TYPE_LABELS[circuit.breakerType] : ""}
          </DesignTag>
        ) : null}
      </div>
      <div className="w-16 shrink-0 text-[11px] text-muted-foreground">
        {circuit.poles ? POLES_LABELS[circuit.poles] : "—"}
      </div>
      <div className="hidden min-w-0 flex-1 truncate text-[11px] text-muted-foreground sm:block">
        {circuit.notes ?? ""}
      </div>
      <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
        <button
          type="button"
          onClick={onEdit}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Edit circuit"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="text-muted-foreground hover:text-destructive"
          aria-label="Delete circuit"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
