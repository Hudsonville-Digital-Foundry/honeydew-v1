import type { InventoryCategory, InventoryCondition, InventoryItem } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTs, fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): InventoryItem {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    name: row.name as string,
    category: (row.category as InventoryCategory | null) ?? null,
    location: (row.location as string | null) ?? null,
    roomId: (row.roomId as string | null) ?? null,
    manufacturer: (row.manufacturer as string | null) ?? null,
    modelNumber: (row.modelNumber as string | null) ?? null,
    serialNumber: (row.serialNumber as string | null) ?? null,
    color: (row.color as string | null) ?? null,
    dimensions: (row.dimensions as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    installDate: fromTs(row.installDate),
    warrantyExpiresAt: fromTs(row.warrantyExpiresAt),
    purchasePrice: (row.purchasePrice as number | null) ?? null,
    condition: (row.condition as InventoryCondition | null) ?? null,
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(item: Partial<InventoryItem>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (item.id !== undefined) out.id = item.id;
  if (item.homeId !== undefined) out.homeId = item.homeId;
  if (item.name !== undefined) out.name = item.name;
  if (item.category !== undefined) out.category = item.category ?? null;
  if (item.location !== undefined) out.location = item.location ?? null;
  if (item.roomId !== undefined) out.roomId = item.roomId ?? null;
  if (item.manufacturer !== undefined) out.manufacturer = item.manufacturer ?? null;
  if (item.modelNumber !== undefined) out.modelNumber = item.modelNumber ?? null;
  if (item.serialNumber !== undefined) out.serialNumber = item.serialNumber ?? null;
  if (item.color !== undefined) out.color = item.color ?? null;
  if (item.dimensions !== undefined) out.dimensions = item.dimensions ?? null;
  if (item.notes !== undefined) out.notes = item.notes ?? null;
  if (item.installDate !== undefined) out.installDate = toTs(item.installDate);
  if (item.warrantyExpiresAt !== undefined) out.warrantyExpiresAt = toTs(item.warrantyExpiresAt);
  if (item.purchasePrice !== undefined) out.purchasePrice = item.purchasePrice;
  if (item.condition !== undefined) out.condition = item.condition ?? null;
  if (item.createdAt !== undefined) out.createdAt = toTs(item.createdAt);
  if (item.updatedAt !== undefined) out.updatedAt = toTs(item.updatedAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createInventoryCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "inventory_items", type, rowId, data);

  return createCollection<InventoryItem, string>({
    id: `inventory_items:${homeId}`,
    getKey: (item) => item.id,
    sync: createSyncAdapter<InventoryItem, string>({
      table: "inventory_items",
      client,
      syncEngineUrl,
      homeId,
      deserialize,
    }),
    onInsert: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("insert", m.key, serialize(m.modified));
      }
    },
    onUpdate: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("update", m.key, serialize(m.modified));
      }
    },
    onDelete: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("delete", m.key, null);
      }
    },
  });
}

export type InventoryCollection = ReturnType<typeof createInventoryCollection>;
