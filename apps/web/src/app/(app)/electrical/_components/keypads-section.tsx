"use client";

import type { ControlKeypad, ControlKeypadButton } from "@honeydew/core";
import { Button, ConfirmDialog, cn } from "@honeydew/ui";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import {
  useCreateKeypad,
  useDeleteKeypad,
  useKeypads,
  useLastSavedRef,
  useRooms,
  useUpdateKeypad,
} from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";

const ghostInputClass =
  "w-full border-0 border-b border-border/40 bg-transparent px-0 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

type Props = {
  controlSystemId: string;
};

/**
 * Keypads list scoped to one control system. Renders directly inside the
 * ControlSystem card. Each keypad expands to show + edit its button
 * assignments inline.
 */
export function KeypadsSection({ controlSystemId }: Props) {
  const { homeId } = useHomeContext();
  const { data: allKeypads = [], isLoading } = useKeypads(homeId);
  const keypads = allKeypads.filter((k) => k.controlSystemId === controlSystemId);

  const [adding, setAdding] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ControlKeypad | null>(null);
  const deleteKeypad = useDeleteKeypad(homeId);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Keypads
          {keypads.length > 0 && (
            <span className="ml-2 text-muted-foreground/70">{keypads.length}</span>
          )}
        </h4>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
          >
            <Plus className="h-3 w-3" />
            Add keypad
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : keypads.length === 0 && !adding ? (
        <p className="text-xs text-muted-foreground">No keypads documented yet.</p>
      ) : (
        <ul className="space-y-2">
          {keypads.map((k) => (
            <li key={k.id}>
              <KeypadRow
                keypad={k}
                expanded={expandedId === k.id}
                onToggle={() => setExpandedId((cur) => (cur === k.id ? null : k.id))}
                onDelete={() => setPendingDelete(k)}
              />
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <KeypadAddForm controlSystemId={controlSystemId} onClose={() => setAdding(false)} />
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.name}" keypad?`}
        description="The button assignments and all metadata will be removed."
        onConfirm={async () => {
          if (pendingDelete) await deleteKeypad.mutateAsync(pendingDelete.id);
        }}
      />
    </div>
  );
}

function KeypadRow({
  keypad,
  expanded,
  onToggle,
  onDelete,
}: {
  keypad: ControlKeypad;
  expanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { homeId } = useHomeContext();
  const { data: rooms = [] } = useRooms(homeId);
  const updateKeypad = useUpdateKeypad(homeId);

  const room = keypad.roomId ? rooms.find((r) => r.id === keypad.roomId) : null;
  const subtitle = [room?.name, keypad.location, keypad.manufacturer].filter(Boolean).join(" · ");

  return (
    <div className="rounded-md border border-border/40 bg-background/40">
      <div className="flex items-center gap-2 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
              expanded && "rotate-180",
            )}
          />
          <div className="min-w-0">
            <div className="truncate text-sm text-foreground">{keypad.name}</div>
            {subtitle && (
              <div className="truncate text-[11px] text-muted-foreground">{subtitle}</div>
            )}
          </div>
          <div className="ml-auto shrink-0 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            {keypad.buttons.length} btn
          </div>
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
          aria-label={`Delete ${keypad.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {expanded && (
        <div className="space-y-3 border-t border-border/30 px-3 py-3">
          <KeypadMetaForm keypad={keypad} rooms={rooms} updateKeypad={updateKeypad} />
          <KeypadButtonsEditor keypad={keypad} updateKeypad={updateKeypad} />
        </div>
      )}
    </div>
  );
}

function KeypadMetaForm({
  keypad,
  rooms,
  updateKeypad,
}: {
  keypad: ControlKeypad;
  rooms: { id: string; name: string }[];
  updateKeypad: ReturnType<typeof useUpdateKeypad>;
}) {
  // See useLastSavedRef for the silent-data-loss scenario this guards
  // against (DVFLW-319).
  const nameRef = useLastSavedRef(keypad.name);
  const locationRef = useLastSavedRef(keypad.location);
  const manufacturerRef = useLastSavedRef(keypad.manufacturer);
  const modelNumberRef = useLastSavedRef(keypad.modelNumber);
  const notesRef = useLastSavedRef(keypad.notes);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Name">
        <input
          defaultValue={keypad.name}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v && v !== nameRef.current) updateKeypad.mutate({ id: keypad.id, name: v });
          }}
          className={ghostInputClass}
        />
      </Field>
      <Field label="Room">
        <select
          value={keypad.roomId ?? ""}
          onChange={(e) => updateKeypad.mutate({ id: keypad.id, roomId: e.target.value || null })}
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
      <Field label="Location">
        <input
          defaultValue={keypad.location ?? ""}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v !== (locationRef.current ?? ""))
              updateKeypad.mutate({ id: keypad.id, location: v });
          }}
          placeholder="e.g. By back door"
          className={ghostInputClass}
        />
      </Field>
      <Field label="Manufacturer">
        <input
          defaultValue={keypad.manufacturer ?? ""}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v !== (manufacturerRef.current ?? ""))
              updateKeypad.mutate({ id: keypad.id, manufacturer: v });
          }}
          placeholder="e.g. Lutron"
          className={ghostInputClass}
        />
      </Field>
      <Field label="Model">
        <input
          defaultValue={keypad.modelNumber ?? ""}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v !== (modelNumberRef.current ?? ""))
              updateKeypad.mutate({ id: keypad.id, modelNumber: v });
          }}
          placeholder="e.g. RRD-W6BRL"
          className={ghostInputClass}
        />
      </Field>
      <Field label="Notes">
        <input
          defaultValue={keypad.notes ?? ""}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim();
            if (v !== (notesRef.current ?? "")) updateKeypad.mutate({ id: keypad.id, notes: v });
          }}
          placeholder="Optional"
          className={ghostInputClass}
        />
      </Field>
    </div>
  );
}

function KeypadButtonsEditor({
  keypad,
  updateKeypad,
}: {
  keypad: ControlKeypad;
  updateKeypad: ReturnType<typeof useUpdateKeypad>;
}) {
  // Local edit state so we batch the buttons array as a single PATCH on save.
  // Otherwise inline editing would PATCH the entire array on every keystroke.
  const [draft, setDraft] = useState<ControlKeypadButton[]>(keypad.buttons);
  const [dirty, setDirty] = useState(false);

  function update(i: number, patch: Partial<ControlKeypadButton>) {
    setDraft((cur) => cur.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));
    setDirty(true);
  }

  function add() {
    setDraft((cur) => [...cur, { button: String(cur.length + 1), action: "" }]);
    setDirty(true);
  }

  function remove(i: number) {
    setDraft((cur) => cur.filter((_, idx) => idx !== i));
    setDirty(true);
  }

  async function save() {
    // Drop empty rows before persisting — otherwise a half-finished add slot
    // would round-trip as `{ button: "5", action: "" }` and clutter the list.
    const cleaned = draft
      .map((b) => ({ button: b.button.trim(), action: b.action.trim() }))
      .filter((b) => b.button !== "" || b.action !== "");
    await updateKeypad.mutateAsync({ id: keypad.id, buttons: cleaned });
    setDirty(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h5 className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
          Button assignments
        </h5>
        <button
          type="button"
          onClick={add}
          className="flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-primary"
        >
          <Plus className="h-3 w-3" />
          Button
        </button>
      </div>
      {draft.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">No buttons assigned yet.</p>
      ) : (
        <div className="space-y-1.5">
          {draft.map((b, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: list is short, locally owned, no stable id available pre-save
            <div key={i} className="flex items-center gap-2">
              <input
                value={b.button}
                onChange={(e) => update(i, { button: e.target.value })}
                placeholder="#"
                className={cn(ghostInputClass, "w-12 shrink-0")}
              />
              <input
                value={b.action}
                onChange={(e) => update(i, { action: e.target.value })}
                placeholder="What this button does"
                className={cn(ghostInputClass, "flex-1")}
              />
              <button
                type="button"
                onClick={() => remove(i)}
                className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
                aria-label="Remove button"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      {dirty && (
        <div className="flex justify-end gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant="whisper"
            onClick={() => {
              setDraft(keypad.buttons);
              setDirty(false);
            }}
          >
            Cancel
          </Button>
          <Button type="button" size="sm" variant="anchor" onClick={save}>
            Save buttons
          </Button>
        </div>
      )}
    </div>
  );
}

function KeypadAddForm({
  controlSystemId,
  onClose,
}: {
  controlSystemId: string;
  onClose: () => void;
}) {
  const { homeId } = useHomeContext();
  const { data: rooms = [] } = useRooms(homeId);
  const createKeypad = useCreateKeypad(homeId);
  const [name, setName] = useState("");
  const [roomId, setRoomId] = useState("");
  const [location, setLocation] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    await createKeypad.mutateAsync({
      controlSystemId,
      name: trimmed,
      roomId: roomId || null,
      location: location.trim() || undefined,
    });
    setName("");
    setRoomId("");
    setLocation("");
    onClose();
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-2 rounded-md border border-dashed border-border/40 p-3"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <input
          // biome-ignore lint/a11y/noAutofocus: form is conditionally mounted on user-initiated "Add keypad" — focus is expected and not surprising
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Keypad name *"
          required
          className={ghostInputClass}
        />
        <select
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          className={ghostInputClass}
        >
          <option value="">Room (optional)</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Location"
          className={ghostInputClass}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="whisper" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          variant="anchor"
          disabled={!name.trim() || createKeypad.isPending}
        >
          Add keypad
        </Button>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}
