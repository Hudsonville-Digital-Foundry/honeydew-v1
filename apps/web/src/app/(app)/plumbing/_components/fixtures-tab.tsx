"use client";

import type { FixtureType, PlumbingFixture } from "@honeydew/core";
import { FIXTURE_TYPES } from "@honeydew/core";
import { Button, ConfirmDialog, Skeleton } from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import {
  Field,
  ghostInputClass,
  ghostInputClassThick,
  humanLabel,
  toDateInputValue,
} from "@/components/forms";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import {
  useCreateFixture,
  useDeleteFixture,
  useFixtures,
  useLastSavedRef,
  useRooms,
  useUpdateFixture,
} from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";

const SKELETON_KEYS = ["s1", "s2", "s3"] as const;

export function FixturesTab() {
  const { homeId } = useHomeContext();
  const { data: fixtures = [], isLoading } = useFixtures(homeId);
  const { data: rooms = [] } = useRooms(homeId);
  const createFixture = useCreateFixture(homeId);
  const deleteFixture = useDeleteFixture(homeId);

  const [adding, setAdding] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PlumbingFixture | null>(null);
  const [name, setName] = useState("");
  const [fixtureType, setFixtureType] = useState<FixtureType | "">("");
  const [roomId, setRoomId] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [modelNumber, setModelNumber] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !fixtureType) return;
    await createFixture.mutateAsync({
      name: name.trim(),
      fixtureType,
      roomId: roomId || null,
      manufacturer: manufacturer.trim() || undefined,
      modelNumber: modelNumber.trim() || undefined,
    });
    setName("");
    setFixtureType("");
    setRoomId("");
    setManufacturer("");
    setModelNumber("");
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
          {fixtures.length} {fixtures.length === 1 ? "fixture" : "fixtures"}
        </p>
        {!adding && (
          <Button variant="anchor" size="pill-sm" onClick={() => setAdding(true)}>
            <MSym name="add" size={14} />
            Add fixture
          </Button>
        )}
      </div>

      {adding && (
        <KodamaCard className="p-5">
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Name">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Master bath sink"
                  required
                  className={ghostInputClassThick}
                />
              </Field>
              <Field label="Type">
                <select
                  value={fixtureType}
                  onChange={(e) => setFixtureType(e.target.value as FixtureType | "")}
                  required
                  className={ghostInputClassThick}
                >
                  <option value="">— Select type —</option>
                  {FIXTURE_TYPES.map((t) => (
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
              <Field label="Manufacturer">
                <input
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  placeholder="e.g. Kohler"
                  className={ghostInputClassThick}
                />
              </Field>
              <Field label="Model" className="sm:col-span-2">
                <input
                  value={modelNumber}
                  onChange={(e) => setModelNumber(e.target.value)}
                  placeholder="e.g. K-72218"
                  className={ghostInputClassThick}
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" size="sm" variant="whisper" onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="anchor"
                disabled={!name.trim() || !fixtureType || createFixture.isPending}
              >
                Add it
              </Button>
            </div>
          </form>
        </KodamaCard>
      )}

      {fixtures.length === 0 && !adding ? (
        <KodamaCard className="p-8 text-center">
          <MSym name="bathtub" size={36} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No fixtures yet. Document faucets, toilets, and tubs so you can find the right cartridge
            or flapper later.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setAdding(true)}>
            Add your first fixture
          </Button>
        </KodamaCard>
      ) : (
        <div className="space-y-2">
          {fixtures.map((f) => (
            <FixtureRow key={f.id} fixture={f} rooms={rooms} onDelete={() => setPendingDelete(f)} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name}"?`}
        description="This fixture will be removed."
        onConfirm={async () => {
          if (pendingDelete) await deleteFixture.mutateAsync(pendingDelete.id);
        }}
      />
    </div>
  );
}

function FixtureRow({
  fixture,
  rooms,
  onDelete,
}: {
  fixture: PlumbingFixture;
  rooms: { id: string; name: string }[];
  onDelete: () => void;
}) {
  const { homeId } = useHomeContext();
  const update = useUpdateFixture(homeId);
  // See useLastSavedRef for the silent-data-loss scenario this guards
  // against (DVFLW-319).
  const nameRef = useLastSavedRef(fixture.name);
  const manufacturerRef = useLastSavedRef(fixture.manufacturer);
  const modelNumberRef = useLastSavedRef(fixture.modelNumber);
  const finishRef = useLastSavedRef(fixture.finish);
  const installDateRef = useLastSavedRef(fixture.installDate);
  const notesRef = useLastSavedRef(fixture.notes);

  return (
    <KodamaCard className="p-4">
      <div className="mb-2 flex items-start justify-between gap-3">
        <input
          defaultValue={fixture.name}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v && v !== nameRef.current) update.mutate({ id: fixture.id, name: v });
          }}
          className="flex-1 border-0 bg-transparent px-0 py-0 font-serif text-base text-foreground focus:outline-none"
        />
        <span className="shrink-0 rounded-full border border-border/50 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          {humanLabel(fixture.fixtureType)}
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
          aria-label={`Delete ${fixture.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Type">
          <select
            value={fixture.fixtureType}
            onChange={(e) =>
              update.mutate({ id: fixture.id, fixtureType: e.target.value as FixtureType })
            }
            className={ghostInputClass}
          >
            {FIXTURE_TYPES.map((t) => (
              <option key={t} value={t}>
                {humanLabel(t)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Room">
          <select
            value={fixture.roomId ?? ""}
            onChange={(e) => update.mutate({ id: fixture.id, roomId: e.target.value || null })}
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
        <Field label="Manufacturer">
          <input
            defaultValue={fixture.manufacturer ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (manufacturerRef.current ?? ""))
                update.mutate({ id: fixture.id, manufacturer: v || null });
            }}
            placeholder="e.g. Kohler"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Model">
          <input
            defaultValue={fixture.modelNumber ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (modelNumberRef.current ?? ""))
                update.mutate({ id: fixture.id, modelNumber: v || null });
            }}
            placeholder="Model number"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Finish">
          <input
            defaultValue={fixture.finish ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (finishRef.current ?? ""))
                update.mutate({ id: fixture.id, finish: v || null });
            }}
            placeholder="e.g. Brushed nickel"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Install date">
          <input
            type="date"
            defaultValue={toDateInputValue(fixture.installDate)}
            onBlur={(e) => {
              const v = e.currentTarget.value;
              if (!v) {
                if (installDateRef.current) update.mutate({ id: fixture.id, installDate: null });
                return;
              }
              const parsed = new Date(v);
              if (!Number.isNaN(parsed.getTime())) {
                update.mutate({ id: fixture.id, installDate: parsed });
              }
            }}
            className={ghostInputClass}
          />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <input
            defaultValue={fixture.notes ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (notesRef.current ?? ""))
                update.mutate({ id: fixture.id, notes: v || null });
            }}
            placeholder="Optional"
            className={ghostInputClass}
          />
        </Field>
      </div>
    </KodamaCard>
  );
}
