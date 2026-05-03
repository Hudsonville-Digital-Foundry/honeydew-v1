"use client";

import type { PlumbingEquipment, PlumbingEquipmentType } from "@honeydew/core";
import { PLUMBING_EQUIPMENT_TYPES } from "@honeydew/core";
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
  useCreatePlumbingEquipment,
  useDeletePlumbingEquipment,
  useLastSavedRef,
  usePlumbingEquipment,
  useRooms,
  useUpdatePlumbingEquipment,
} from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";

const SKELETON_KEYS = ["s1", "s2"] as const;

export function EquipmentTab() {
  const { homeId } = useHomeContext();
  const { data: equipment = [], isLoading } = usePlumbingEquipment(homeId);
  const { data: rooms = [] } = useRooms(homeId);
  const createEquipment = useCreatePlumbingEquipment(homeId);
  const deleteEquipment = useDeletePlumbingEquipment(homeId);

  const [adding, setAdding] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PlumbingEquipment | null>(null);
  const [name, setName] = useState("");
  const [equipmentType, setEquipmentType] = useState<PlumbingEquipmentType | "">("");
  const [location, setLocation] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [modelNumber, setModelNumber] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !equipmentType) return;
    await createEquipment.mutateAsync({
      name: name.trim(),
      equipmentType,
      location: location.trim() || undefined,
      manufacturer: manufacturer.trim() || undefined,
      modelNumber: modelNumber.trim() || undefined,
    });
    setName("");
    setEquipmentType("");
    setLocation("");
    setManufacturer("");
    setModelNumber("");
    setAdding(false);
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
          {equipment.length} {equipment.length === 1 ? "unit" : "units"}
        </p>
        {!adding && (
          <Button variant="anchor" size="pill-sm" onClick={() => setAdding(true)}>
            <MSym name="add" size={14} />
            Add equipment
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
                  placeholder="e.g. Water heater"
                  required
                  className={ghostInputClassThick}
                />
              </Field>
              <Field label="Type">
                <select
                  value={equipmentType}
                  onChange={(e) => setEquipmentType(e.target.value as PlumbingEquipmentType | "")}
                  required
                  className={ghostInputClassThick}
                >
                  <option value="">— Select type —</option>
                  {PLUMBING_EQUIPMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {humanLabel(t)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Location">
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Mechanical room"
                  className={ghostInputClassThick}
                />
              </Field>
              <Field label="Manufacturer">
                <input
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  placeholder="e.g. Rheem"
                  className={ghostInputClassThick}
                />
              </Field>
              <Field label="Model" className="sm:col-span-2">
                <input
                  value={modelNumber}
                  onChange={(e) => setModelNumber(e.target.value)}
                  placeholder="Model number"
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
                disabled={!name.trim() || !equipmentType || createEquipment.isPending}
              >
                Add it
              </Button>
            </div>
          </form>
        </KodamaCard>
      )}

      {equipment.length === 0 && !adding ? (
        <KodamaCard className="p-8 text-center">
          <MSym name="water_pump" size={36} className="mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No equipment yet. Document the water heater and softener so service intervals don't
            slip.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setAdding(true)}>
            Add your first unit
          </Button>
        </KodamaCard>
      ) : (
        <div className="space-y-3">
          {equipment.map((e) => (
            <EquipmentCard key={e.id} item={e} rooms={rooms} onDelete={() => setPendingDelete(e)} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name}"?`}
        description="This equipment will be removed."
        onConfirm={async () => {
          if (pendingDelete) await deleteEquipment.mutateAsync(pendingDelete.id);
        }}
      />
    </div>
  );
}

function EquipmentCard({
  item,
  rooms,
  onDelete,
}: {
  item: PlumbingEquipment;
  rooms: { id: string; name: string }[];
  onDelete: () => void;
}) {
  const { homeId } = useHomeContext();
  const update = useUpdatePlumbingEquipment(homeId);
  // See useLastSavedRef for the silent-data-loss scenario this guards
  // against (DVFLW-319).
  const nameRef = useLastSavedRef(item.name);
  const locationRef = useLastSavedRef(item.location);
  const manufacturerRef = useLastSavedRef(item.manufacturer);
  const modelNumberRef = useLastSavedRef(item.modelNumber);
  const serialNumberRef = useLastSavedRef(item.serialNumber);
  const capacityRef = useLastSavedRef(item.capacity);
  const installDateRef = useLastSavedRef(item.installDate);
  const serviceNotesRef = useLastSavedRef(item.serviceNotes);
  const notesRef = useLastSavedRef(item.notes);

  return (
    <KodamaCard className="p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <input
          defaultValue={item.name}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v && v !== nameRef.current) update.mutate({ id: item.id, name: v });
          }}
          className="flex-1 border-0 bg-transparent px-0 py-0 font-serif text-lg text-foreground focus:outline-none"
        />
        <span className="shrink-0 rounded-full border border-border/50 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          {humanLabel(item.equipmentType)}
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
          aria-label={`Delete ${item.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Type">
          <select
            value={item.equipmentType}
            onChange={(e) =>
              update.mutate({
                id: item.id,
                equipmentType: e.target.value as PlumbingEquipmentType,
              })
            }
            className={ghostInputClass}
          >
            {PLUMBING_EQUIPMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {humanLabel(t)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Room">
          <select
            value={item.roomId ?? ""}
            onChange={(e) => update.mutate({ id: item.id, roomId: e.target.value || null })}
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
        <Field label="Location" className="sm:col-span-2">
          <input
            defaultValue={item.location ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (locationRef.current ?? ""))
                update.mutate({ id: item.id, location: v || null });
            }}
            placeholder="e.g. Mechanical room, NW corner"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Manufacturer">
          <input
            defaultValue={item.manufacturer ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (manufacturerRef.current ?? ""))
                update.mutate({ id: item.id, manufacturer: v || null });
            }}
            placeholder="e.g. Rheem"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Model">
          <input
            defaultValue={item.modelNumber ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (modelNumberRef.current ?? ""))
                update.mutate({ id: item.id, modelNumber: v || null });
            }}
            placeholder="Model number"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Serial">
          <input
            defaultValue={item.serialNumber ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (serialNumberRef.current ?? ""))
                update.mutate({ id: item.id, serialNumber: v || null });
            }}
            placeholder="Optional"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Capacity">
          <input
            defaultValue={item.capacity ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (capacityRef.current ?? ""))
                update.mutate({ id: item.id, capacity: v || null });
            }}
            placeholder="e.g. 50 gal, 11 GPM, 32K grain"
            className={ghostInputClass}
          />
        </Field>
        <Field label="Install date">
          <input
            type="date"
            defaultValue={toDateInputValue(item.installDate)}
            onBlur={(e) => {
              const v = e.currentTarget.value;
              if (!v) {
                if (installDateRef.current) update.mutate({ id: item.id, installDate: null });
                return;
              }
              const parsed = new Date(v);
              if (!Number.isNaN(parsed.getTime())) {
                update.mutate({ id: item.id, installDate: parsed });
              }
            }}
            className={ghostInputClass}
          />
        </Field>
        <Field label="Service notes" className="sm:col-span-2">
          <textarea
            defaultValue={item.serviceNotes ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (serviceNotesRef.current ?? ""))
                update.mutate({ id: item.id, serviceNotes: v || null });
            }}
            rows={2}
            placeholder="Anode rod replaced 2024, salt refilled monthly, etc."
            className={`${ghostInputClass} resize-none`}
          />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <input
            defaultValue={item.notes ?? ""}
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v !== (notesRef.current ?? "")) update.mutate({ id: item.id, notes: v || null });
            }}
            placeholder="Optional"
            className={ghostInputClass}
          />
        </Field>
      </div>
    </KodamaCard>
  );
}
