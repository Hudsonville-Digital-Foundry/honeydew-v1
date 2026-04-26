"use client";

import { EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import { useInventoryItems, useRooms } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { ScopedSearch } from "@/components/search/scoped-search";
import { AddItemSheet } from "./_components/add-item-sheet";
import { InventoryRow } from "./_components/inventory-row";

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
    <div>
      <PageHeader
        title="Inventory"
        description={
          items.length === 0
            ? "Nothing tracked yet"
            : `${items.length} ${items.length === 1 ? "item" : "items"} in the home`
        }
        actions={
          <>
            <ScopedSearch type="inventory" placeholder="Search inventory…" className="w-64" />
            <AddItemSheet />
          </>
        }
      />

      {isLoading && <RowListSkeleton />}

      {!isLoading && items.length === 0 && (
        <EmptyState
          title="Nothing tracked yet."
          description="The water heater, the furnace, the fridge — start with whatever's most important."
        />
      )}

      {!isLoading &&
        sortedGroups.map(([location, { items: groupItems }]) => (
          <section key={location} className="mb-8">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
              {location}
            </h2>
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
