"use client";

import type { PlumbingShutoff, ShutoffType } from "@honeydew/core";
import { SHUTOFF_TYPES } from "@honeydew/core";
import { Button, ConfirmDialog, Skeleton } from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Field, ghostInputClass, ghostInputClassThick, humanLabel } from "@/components/forms";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import {
  useCreateShutoff,
  useDeleteShutoff,
  useLastSavedRef,
  useRooms,
  useShutoffs,
  useUpdateShutoff,
} from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";

const SKELETON_KEYS = ["s1", "s2", "s3"] as const;

export function ShutoffsTab() {
  const { homeId } = useHomeContext();
  const { data: shutoffs = [], isLoading } = useShutoffs(homeId);
  const { data: rooms = [] } = useRooms(homeId);
  const createShutoff = useCreateShutoff(homeId);
  const deleteShutoff = useDeleteShutoff(homeId);

  const [adding, setAdding] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PlumbingShutoff | null>(null);
  const [name, setName] = useState("");
  const [shutoffType, setShutoffType] = useState<ShutoffType | "">("");
  const [location, setLocation] = useState("");
  const [roomId, setRoomId] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !shutoffType) return;
    await createShutoff.mutateAsync({
      name: name.trim(),
      shutoffType,
      location: location.trim() || undefined,
      roomId: roomId || null,
    });
    setName("");
    setShutoffType("");
    setLocation("");
    setRoomId("");
    setAdding(false);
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
          {shutoffs.length} {shutoffs.length === 1 ? "shutoff" : "shutoffs"}
        </p>
        {!adding && (
          <Button variant="anchor" size="pill-sm" onClick={() => setAdding(true)}>
            <MSym name="add" size={14} />
            Add shutoff
          </Button>
        )}
      </div>

      {adding && (
        <KodamaCard className="p-5">
          <form onSubmit={handleAdd} className="space-y-3">
            <Field label="Name">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Main shutoff, Kitchen sink"
                required
                className={ghostInputClassThick}
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Type">
                <select
                  value={shutoffType}
                  onChange={(e) => setShutoffType(e.target.value as ShutoffType | "")}
                  required
                  className={ghostInputClassThick}
                >
                  <option value="">— Select type —</option>
                  {SHUTOFF_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {humanLabel(t)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Room">
                <select
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  className={ghostInputClassThick}
                >
                  <option value="">—</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Location">
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Basement, NW corner near meter"
                className={ghostInputClassThick}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" size="sm" variant="whisper" onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="anchor"
                disabled={!name.trim() || !shutoffType || createShutoff.isPending}
              >
                Add it
              </Button>
            </div>
          </form>
        </KodamaCard>
      )}

      {shutoffs.length === 0 && !adding ? (
        <KodamaCard className="p-8 text-center">
          <MSym name="water_drop" size={36} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No shutoffs documented yet. Capture the main first — it's the one you'll need at 2am.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setAdding(true)}>
            Add your first shutoff
          </Button>
        </KodamaCard>
      ) : (
        <div className="space-y-2">
          {shutoffs.map((s) => (
            <ShutoffRow key={s.id} shutoff={s} rooms={rooms} onDelete={() => setPendingDelete(s)} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name}"?`}
        description="This shutoff will be removed."
        onConfirm={async () => {
          if (pendingDelete) await deleteShutoff.mutateAsync(pendingDelete.id);
        }}
      />
    </div>
  );
}

function ShutoffRow({
  shutoff,
  rooms,
  onDelete,
}: {
  shutoff: PlumbingShutoff;
  rooms: { id: string; name: string }[];
  onDelete: () => void;
}) {
  const { homeId } = useHomeContext();
  const update = useUpdateShutoff(homeId);
  // See useLastSavedRef for the silent-data-loss scenario this guards
  // against (DVFLW-319). Compare against the latest server value, not the
  // closure-captured prop.
  const nameRef = useLastSavedRef(shutoff.name);
  const locationRef = useLastSavedRef(shutoff.location);
  const notesRef = useLastSavedRef(shutoff.notes);

  return (
    <KodamaCard className="p-4">
      <div className="mb-2 flex items-start justify-between gap-3">
        <input
          defaultValue={shutoff.name}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v && v !== nameRef.current) update.mutate({ id: shutoff.id, name: v });
          }}
          className="flex-1 border-0 bg-transparent px-0 py-0 font-serif text-base text-foreground focus:outline-none"
        />
        <span className="shrink-0 rounded-full border border-border/50 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          {humanLabel(shutoff.shutoffType)}
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
          aria-label={`Delete ${shutoff.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Room">
          <select
            value={shutoff.roomId ?? ""}
            onChange={(e) => update.mutate({ id: shutoff.id, roomId: e.target.value || null })}
            className={ghostInputClass}
          >
            <option value="">—</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Type">
          <select
            value={shutoff.shutoffType}
            onChange={(e) =>
              update.mutate({ id: shutoff.id, shutoffType: e.target.value as ShutoffType })
            }
            className={ghostInputClass}
          >
            {SHUTOFF_TYPES.map((t) => (
              <option key={t} value={t}>
                {humanLabel(t)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Location" className="sm:col-span-2">
          <input
            defaultValue={shutoff.location ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (locationRef.current ?? ""))
                update.mutate({ id: shutoff.id, location: v || null });
            }}
            placeholder="e.g. Basement, NW corner near meter"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <input
            defaultValue={shutoff.notes ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (notesRef.current ?? ""))
                update.mutate({ id: shutoff.id, notes: v || null });
            }}
            placeholder="Optional"
            className={ghostInputClass}
          />
        </Field>
      </div>
    </KodamaCard>
  );
}
