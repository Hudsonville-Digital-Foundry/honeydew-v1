"use client";

import { Button } from "@honeydew/ui";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDb, useInventoryItems, usePlants, useRooms } from "@/lib/db";

export function RoomsSection() {
  const { data: rooms, collection: roomsCollection } = useRooms();
  const { data: inventoryItems } = useInventoryItems();
  const { data: plants } = usePlants();
  const { homeId } = useDb();

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [floor, setFloor] = useState("");

  const sorted = [...rooms].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  function handleAdd() {
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const now = new Date();
    roomsCollection.insert({
      id: crypto.randomUUID(),
      homeId,
      name: trimmedName,
      floor: floor.trim() || null,
      sortOrder: rooms.length,
      createdAt: now,
      updatedAt: now,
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
      const confirmed = confirm(
        `This room has ${total} item${total === 1 ? "" : "s"} — they'll become ungrouped. Remove?`,
      );
      if (!confirmed) return;
    }

    roomsCollection.delete(roomId);
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Rooms</h2>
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

      <div className="rounded-2xl bg-card px-5 whisper-lift">
        {sorted.length === 0 ? (
          <p className="py-5 text-sm font-light text-aether-text-muted">
            No rooms yet. Add rooms to organize your inventory by where things are in the home.
          </p>
        ) : (
          sorted.map((room) => (
            <div
              key={room.id}
              className="group flex items-center gap-3 py-4 first:pt-5 last:pb-5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-normal text-aether-text">{room.name}</p>
                {room.floor && (
                  <p className="text-xs font-light text-aether-text-muted">{room.floor}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDelete(room.id)}
                className="shrink-0 text-aether-outline opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity"
                aria-label={`Delete ${room.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>

      {showForm && (
        <div className="mt-4 rounded-2xl bg-card px-5 py-5 whisper-lift">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Kitchen"
            autoFocus
            className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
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
            className="mt-3 w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-xs text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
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
    </section>
  );
}
