import type { MaintenanceItem } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTs, fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): MaintenanceItem {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    intervalType: row.intervalType as MaintenanceItem["intervalType"],
    intervalValue: row.intervalValue as number,
    season: (row.season as MaintenanceItem["season"]) ?? null,
    lastCompletedAt: fromTs(row.lastCompletedAt),
    nextDueAt: fromTs(row.nextDueAt),
    inventoryItemId: (row.inventoryItemId as string | null) ?? null,
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(item: Partial<MaintenanceItem>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (item.id !== undefined) out.id = item.id;
  if (item.homeId !== undefined) out.homeId = item.homeId;
  if (item.title !== undefined) out.title = item.title;
  if (item.description !== undefined) out.description = item.description ?? null;
  if (item.intervalType !== undefined) out.intervalType = item.intervalType;
  if (item.intervalValue !== undefined) out.intervalValue = item.intervalValue;
  if (item.season !== undefined) out.season = item.season ?? null;
  if (item.lastCompletedAt !== undefined) out.lastCompletedAt = toTs(item.lastCompletedAt);
  if (item.nextDueAt !== undefined) out.nextDueAt = toTs(item.nextDueAt);
  if (item.inventoryItemId !== undefined) out.inventoryItemId = item.inventoryItemId ?? null;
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

export function createMaintenanceCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "maintenance_items", type, rowId, data);

  return createCollection<MaintenanceItem, string>({
    id: `maintenance_items:${homeId}`,
    getKey: (item) => item.id,
    sync: createSyncAdapter<MaintenanceItem, string>({
      table: "maintenance_items",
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

export type MaintenanceCollection = ReturnType<typeof createMaintenanceCollection>;
