"use client";

import { Button, ConfirmDialog } from "@honeydew/ui";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCreateRoom, useDeleteRoom, useInventoryItems, usePlants, useRooms } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

export function RoomsSection() {
  const { homeId } = useDb();
  const { data: rooms = [] } = useRooms(homeId);
  const { data: inventoryItems = [] } = useInventoryItems(homeId);
  const { data: plants = [] } = usePlants(homeId);
  const createRoom = useCreateRoom(homeId);
  const deleteRoom = useDeleteRoom(homeId);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [floor, setFloor] = useState("");
  const [pendingRoom, setPendingRoom] = useState<{ id: string; linkedCount: number } | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (showForm) nameInputRef.current?.focus();
  }, [showForm]);

  const sorted = [...rooms].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  function handleAdd() {
    const trimmedName = name.trim();
    if (!trimmedName) return;

    createRoom.mutate({
      name: trimmedName,
      floor: floor.trim() || null,
      sortOrder: rooms.length,
    });

    setName("");
    setFloor("");
    setShowForm(false);
  }

  function handleDelete(roomId: string) {
    const linkedInventory = inventoryItems.filter((item) => item.roomId === roomId);
    const linkedPlants = plants.filter((plant) => plant.roomId === roomId);
    const total = linkedInventory.length + linkedPlants.length;

    if (total > 0) {
      setPendingRoom({ id: roomId, linkedCount: total });
    } else {
      deleteRoom.mutate(roomId);
    }
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-muted-foreground tracking-[0.02em]">Rooms</h2>
        <Button
          variant="whisper"
          size="pill-sm"
          type="button"
          onClick={() => setShowForm((v) => !v)}
        >
          <Plus className="mr-1 h-3 w-3" />
          Add a room
        </Button>
      </div>

      <div className="rounded-2xl bg-card px-5 shadow-sm">
        {sorted.length === 0 ? (
          <p className="py-5 text-sm font-light text-muted-foreground">
            No rooms yet. Add rooms to organize your inventory by where things are in the home.
          </p>
        ) : (
          sorted.map((room) => (
            <div key={room.id} className="group flex items-center gap-3 py-4 first:pt-5 last:pb-5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-normal text-foreground">{room.name}</p>
                {room.floor && (
                  <p className="text-xs font-light text-muted-foreground">{room.floor}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDelete(room.id)}
                className="shrink-0 text-muted opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition-opacity"
                aria-label={`Delete ${room.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>

      {showForm && (
        <div className="mt-4 rounded-2xl bg-card px-5 py-5 shadow-sm">
          <input
            ref={nameInputRef}
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Kitchen"
            className="w-full border-0 border-b-2 border-border bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd();
              if (e.key === "Escape") {
                setShowForm(false);
                setName("");
                setFloor("");
              }
            }}
          />
          <input
            type="text"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            placeholder="e.g. 1st"
            className="mt-3 w-full border-0 border-b-2 border-border bg-transparent px-0 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd();
              if (e.key === "Escape") {
                setShowForm(false);
                setName("");
                setFloor("");
              }
            }}
          />
          <div className="mt-4 flex items-center gap-3">
            <Button
              variant="anchor"
              size="pill-sm"
              type="button"
              onClick={handleAdd}
              disabled={!name.trim()}
            >
              Add
            </Button>
            <Button
              variant="whisper"
              size="pill-sm"
              type="button"
              onClick={() => {
                setShowForm(false);
                setName("");
                setFloor("");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={!!pendingRoom}
        onOpenChange={(open) => !open && setPendingRoom(null)}
        title="Remove room?"
        description={
          pendingRoom
            ? `${pendingRoom.linkedCount} item${pendingRoom.linkedCount === 1 ? "" : "s"} will become ungrouped.`
            : undefined
        }
        confirmLabel="Remove"
        onConfirm={async () => {
          if (pendingRoom) deleteRoom.mutate(pendingRoom.id);
        }}
      />
    </section>
  );
}
