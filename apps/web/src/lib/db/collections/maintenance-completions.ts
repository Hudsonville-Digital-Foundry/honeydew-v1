import type { MaintenanceCompletion } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): MaintenanceCompletion {
  return {
    id: row.id as string,
    itemId: row.itemId as string,
    homeId: row.homeId as string,
    completedById: row.completedById as string,
    completedAt: fromTsRequired(row.completedAt),
    cost: (row.cost as number | null) ?? null,
    contractorId: (row.contractorId as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
  };
}

function serialize(item: Partial<MaintenanceCompletion>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (item.id !== undefined) out.id = item.id;
  if (item.itemId !== undefined) out.itemId = item.itemId;
  if (item.homeId !== undefined) out.homeId = item.homeId;
  if (item.completedById !== undefined) out.completedById = item.completedById;
  if (item.completedAt !== undefined) out.completedAt = toTs(item.completedAt);
  if (item.cost !== undefined) out.cost = item.cost ?? null;
  if (item.contractorId !== undefined) out.contractorId = item.contractorId ?? null;
  if (item.notes !== undefined) out.notes = item.notes ?? null;
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createMaintenanceCompletionsCollection({
  homeId,
  clientId,
  syncEngineUrl,
  client,
}: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "maintenance_completions", type, rowId, data);

  return createCollection<MaintenanceCompletion, string>({
    id: `maintenance_completions:${homeId}`,
    getKey: (item) => item.id,
    sync: createSyncAdapter<MaintenanceCompletion, string>({
      table: "maintenance_completions",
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
    onDelete: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("delete", m.key, null);
      }
    },
  });
}

export type MaintenanceCompletionsCollection = ReturnType<
  typeof createMaintenanceCompletionsCollection
>;
