"use client";

import type { AvSpeaker, AvZone, Room, SpeakerMountType } from "@honeydew/core";
import { SPEAKER_MOUNT_TYPES } from "@honeydew/core";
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
  useCreateSpeaker,
  useDeleteSpeaker,
  useDeleteZone,
  useRooms,
  useUpdateSpeaker,
  useUpdateZone,
  useZoneSpeakers,
} from "@/lib/hooks";

const MOUNT_TYPE_LABELS: Record<SpeakerMountType, string> = {
  ceiling: "Ceiling",
  wall: "Wall-mount",
  in_wall: "In-wall",
  outdoor: "Outdoor",
  free_standing: "Free-standing",
  other: "Other",
};

function mountTypeTone(t: SpeakerMountType): "warning" | "muted" {
  return t === "outdoor" ? "warning" : "muted";
}

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

type Props = {
  zone: AvZone;
  onClose: () => void;
  homeId: string;
};

export function ZoneDetailSheet({ zone, onClose, homeId }: Props) {
  const updateZone = useUpdateZone(homeId);
  const deleteZone = useDeleteZone(homeId);
  const { data: speakers = [] } = useZoneSpeakers(homeId, zone.id);
  const { data: rooms = [] } = useRooms(homeId);
  const createSpeaker = useCreateSpeaker(homeId);
  const updateSpeaker = useUpdateSpeaker(homeId);
  const deleteSpeaker = useDeleteSpeaker(homeId);

  const [editingSpeakerId, setEditingSpeakerId] = useState<string | null>(null);
  const [pending, setPending] = useState<{
    title: string;
    description?: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Add-speaker form state
  const [addLabel, setAddLabel] = useState("");
  const [addMountType, setAddMountType] = useState<SpeakerMountType | "">("");
  const [addRoomId, setAddRoomId] = useState("");
  const [addManufacturer, setAddManufacturer] = useState("");
  const [addModel, setAddModel] = useState("");
  const [addNotes, setAddNotes] = useState("");

  const sortedSpeakers = [...speakers].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  async function handleAddSpeaker(e: React.FormEvent) {
    e.preventDefault();
    const label = addLabel.trim();
    if (!label) return;
    await createSpeaker.mutateAsync({
      zoneId: zone.id,
      label,
      mountType: addMountType || undefined,
      roomId: addRoomId || undefined,
      manufacturer: addManufacturer.trim() || undefined,
      modelNumber: addModel.trim() || undefined,
      notes: addNotes.trim() || undefined,
    });
    setAddLabel("");
    setAddMountType("");
    setAddRoomId("");
    setAddManufacturer("");
    setAddModel("");
    setAddNotes("");
  }

  function handleDeleteZone() {
    setPending({
      title: "Delete zone?",
      description: `"${zone.name}" and all its speakers will be removed.`,
      onConfirm: async () => {
        await deleteZone.mutateAsync(zone.id);
        onClose();
      },
    });
  }

  function handleZonePatch(patch: Partial<AvZone>) {
    updateZone.mutate({ id: zone.id, ...patch });
  }

  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="w-full sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>
              <EditableField
                value={zone.name}
                onSave={(v) => {
                  const trimmed = v.trim();
                  if (trimmed && trimmed !== zone.name) {
                    handleZonePatch({ name: trimmed });
                  }
                }}
                placeholder="Zone name"
                className="text-2xl font-light tracking-[-0.02em] text-foreground"
              />
            </SheetTitle>
          </SheetHeader>

          <div className="mt-6 space-y-6">
            {/* Metadata */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <div className="col-span-2">
                <MetaField label="Notes">
                  <EditableField
                    value={zone.notes}
                    onSave={(v) => handleZonePatch({ notes: v.trim() || null })}
                    placeholder="Anything worth remembering."
                    type="textarea"
                  />
                </MetaField>
              </div>
            </div>

            <Separator />

            {/* Speakers */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <MSym name="speaker" size={18} className="text-muted-foreground" />
                <h3 className="font-serif text-base text-foreground">
                  Speakers <span className="text-muted-foreground">· {sortedSpeakers.length}</span>
                </h3>
              </div>

              {sortedSpeakers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No speakers yet. Add one below.</p>
              ) : (
                <div className="divide-y divide-border/30 rounded-md border border-border/30">
                  {sortedSpeakers.map((s) => (
                    <SpeakerRow
                      key={s.id}
                      speaker={s}
                      rooms={rooms}
                      editing={editingSpeakerId === s.id}
                      onEdit={() => setEditingSpeakerId(s.id)}
                      onCancelEdit={() => setEditingSpeakerId(null)}
                      onSave={async (patch) => {
                        await updateSpeaker.mutateAsync({
                          zoneId: zone.id,
                          id: s.id,
                          ...patch,
                        });
                        setEditingSpeakerId(null);
                      }}
                      onDelete={() => {
                        setPending({
                          title: "Delete speaker?",
                          description: `"${s.label}" will be removed from the zone.`,
                          onConfirm: async () => {
                            await deleteSpeaker.mutateAsync({ zoneId: zone.id, id: s.id });
                          },
                        });
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Add-speaker form */}
              <form
                onSubmit={handleAddSpeaker}
                className="rounded-md border border-dashed border-border/40 p-3"
              >
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Add a speaker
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
                    value={addMountType}
                    onChange={(e) => setAddMountType(e.target.value as SpeakerMountType | "")}
                    className={cn(ghostInputClass, "col-span-2")}
                  >
                    <option value="">Mount type</option>
                    {SPEAKER_MOUNT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {MOUNT_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={addRoomId}
                    onChange={(e) => setAddRoomId(e.target.value)}
                    className={cn(ghostInputClass, "col-span-2")}
                  >
                    <option value="">— Room —</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-2 grid grid-cols-6 gap-2">
                  <input
                    type="text"
                    value={addManufacturer}
                    onChange={(e) => setAddManufacturer(e.target.value)}
                    placeholder="Brand"
                    className={cn(ghostInputClass, "col-span-2")}
                  />
                  <input
                    type="text"
                    value={addModel}
                    onChange={(e) => setAddModel(e.target.value)}
                    placeholder="Model"
                    className={cn(ghostInputClass, "col-span-2")}
                  />
                  <input
                    type="text"
                    value={addNotes}
                    onChange={(e) => setAddNotes(e.target.value)}
                    placeholder="Notes"
                    className={cn(ghostInputClass, "col-span-1")}
                  />
                  <div className="col-span-1 flex items-end justify-end">
                    <Button
                      type="submit"
                      size="sm"
                      variant="anchor"
                      disabled={!addLabel.trim() || createSpeaker.isPending}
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
                onClick={handleDeleteZone}
                disabled={deleteZone.isPending}
                className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete zone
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

type SpeakerPatch = {
  label?: string;
  mountType?: SpeakerMountType;
  roomId?: string | null;
  manufacturer?: string;
  modelNumber?: string;
  notes?: string;
};

function SpeakerRow({
  speaker,
  rooms,
  editing,
  onEdit,
  onCancelEdit,
  onSave,
  onDelete,
}: {
  speaker: AvSpeaker;
  rooms: Room[];
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (patch: SpeakerPatch) => Promise<void>;
  onDelete: () => void;
}) {
  const [label, setLabel] = useState(speaker.label);
  const [mountType, setMountType] = useState<SpeakerMountType | "">(speaker.mountType ?? "");
  const [roomId, setRoomId] = useState(speaker.roomId ?? "");
  const [manufacturer, setManufacturer] = useState(speaker.manufacturer ?? "");
  const [modelNumber, setModelNumber] = useState(speaker.modelNumber ?? "");
  const [notes, setNotes] = useState(speaker.notes ?? "");

  if (editing) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const trimmedLabel = label.trim();
          if (!trimmedLabel) return;
          await onSave({
            label: trimmedLabel,
            mountType: mountType || undefined,
            roomId: roomId || null,
            manufacturer: manufacturer.trim() || undefined,
            modelNumber: modelNumber.trim() || undefined,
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
            value={mountType}
            onChange={(e) => setMountType(e.target.value as SpeakerMountType | "")}
            className={cn(ghostInputClass, "col-span-2")}
          >
            <option value="">Mount type</option>
            {SPEAKER_MOUNT_TYPES.map((t) => (
              <option key={t} value={t}>
                {MOUNT_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <select
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className={cn(ghostInputClass, "col-span-2")}
          >
            <option value="">— Room —</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-6 gap-2">
          <input
            type="text"
            value={manufacturer}
            onChange={(e) => setManufacturer(e.target.value)}
            placeholder="Brand"
            className={cn(ghostInputClass, "col-span-2")}
          />
          <input
            type="text"
            value={modelNumber}
            onChange={(e) => setModelNumber(e.target.value)}
            placeholder="Model"
            className={cn(ghostInputClass, "col-span-2")}
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes"
            className={cn(ghostInputClass, "col-span-1")}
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

  const roomName = speaker.roomId ? rooms.find((r) => r.id === speaker.roomId)?.name : null;
  const brandModel = [speaker.manufacturer, speaker.modelNumber].filter(Boolean).join(" ");

  return (
    <div className="group flex items-center gap-3 px-3 py-2 text-sm">
      <div className="min-w-0 flex-1 truncate text-foreground">{speaker.label}</div>
      <div className="shrink-0">
        {speaker.mountType ? (
          <DesignTag tone={mountTypeTone(speaker.mountType)}>
            {MOUNT_TYPE_LABELS[speaker.mountType]}
          </DesignTag>
        ) : null}
      </div>
      <div className="hidden w-24 shrink-0 truncate text-[11px] text-muted-foreground sm:block">
        {roomName ?? ""}
      </div>
      <div className="hidden w-32 shrink-0 truncate text-[11px] text-muted-foreground sm:block">
        {brandModel}
      </div>
      <div className="hidden min-w-0 flex-1 truncate text-[11px] text-muted-foreground md:block">
        {speaker.notes ?? ""}
      </div>
      <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
        <button
          type="button"
          onClick={onEdit}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Edit speaker"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="text-muted-foreground hover:text-destructive"
          aria-label="Delete speaker"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
