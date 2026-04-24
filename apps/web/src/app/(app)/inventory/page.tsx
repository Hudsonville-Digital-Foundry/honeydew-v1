"use client";

import { Skeleton } from "@honeydew/ui";
import { useInventoryItems, useRooms } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddItemSheet } from "./_components/add-item-sheet";
import { InventoryRow } from "./_components/inventory-row";

const SKELETON_KEYS = ["s1", "s2", "s3", "s4", "s5"];

export default function InventoryPage() {
  const { homeId } = useDb();
  const { data: items = [], isLoading } = useInventoryItems(homeId);
  const { data: rooms = [] } = useRooms(homeId);
  const roomNameMap = new Map(rooms.map((r) => [r.id, r.name]));
  const roomSortMap = new Map(rooms.map((r) => [r.id, r.sortOrder]));

  const groups = new Map<string, { sortKey: number; items: typeof items }>();
  for (const item of items) {
    let key: string;
    let sortKey: number;
    const roomName = item.roomId ? roomNameMap.get(item.roomId) : undefined;
    if (item.roomId && roomName !== undefined) {
      key = roomName;
      sortKey = roomSortMap.get(item.roomId) ?? 0;
    } else if (item.location?.trim()) {
      key = item.location.trim();
      sortKey = 1000;
    } else {
      key = "Ungrouped";
      sortKey = 9999;
    }
    const group = groups.get(key) ?? { sortKey, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }

  const sortedGroups = [...groups.entries()].sort(([, a], [, b]) => a.sortKey - b.sortKey);

  return (
    <div className="mx-auto max-w-4xl p-6 md:p-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Inventory</h1>
          <p className="mt-1 text-sm font-light text-muted-foreground">
            {items.length === 0
              ? "Nothing tracked yet"
              : `${items.length} ${items.length === 1 ? "item" : "items"} in the home`}
          </p>
        </div>
        <AddItemSheet />
      </div>

      {isLoading && (
        <div className="rounded-2xl bg-card px-5 py-3 shadow-sm space-y-3">
          {SKELETON_KEYS.map((k) => (
            <Skeleton key={k} className="h-12 w-full" />
          ))}
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-foreground tracking-[-0.02em]">
            Nothing tracked yet.
          </p>
          <p className="max-w-sm text-sm font-light text-muted-foreground">
            The water heater, the furnace, the fridge — start with whatever's most important.
          </p>
        </div>
      )}

      {!isLoading &&
        sortedGroups.map(([location, { items: groupItems }]) => (
          <section key={location} className="mb-8">
            <h2 className="mb-3 text-sm font-normal text-foreground">{location}</h2>
            <div className="rounded-2xl bg-card px-5 shadow-sm">
              {groupItems.map((item) => (
                <InventoryRow key={item.id} item={item} />
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
