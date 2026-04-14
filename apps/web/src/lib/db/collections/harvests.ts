import type { Harvest } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Harvest {
  return {
    id: row.id as string,
    plantId: row.plantId as string,
    harvestedById: row.harvestedById as string,
    harvestedAt: fromTsRequired(row.harvestedAt),
    quantity: (row.quantity as number | null) ?? null,
    unit: (row.unit as Harvest["unit"]) ?? null,
    notes: (row.notes as string | null) ?? null,
  };
}

function serialize(harvest: Partial<Harvest>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (harvest.id !== undefined) out.id = harvest.id;
  if (harvest.plantId !== undefined) out.plantId = harvest.plantId;
  if (harvest.harvestedById !== undefined) out.harvestedById = harvest.harvestedById;
  if (harvest.harvestedAt !== undefined) out.harvestedAt = toTs(harvest.harvestedAt);
  if (harvest.quantity !== undefined) out.quantity = harvest.quantity ?? null;
  if (harvest.unit !== undefined) out.unit = harvest.unit ?? null;
  if (harvest.notes !== undefined) out.notes = harvest.notes ?? null;
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createHarvestsCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "harvests", type, rowId, data);

  return createCollection<Harvest, string>({
    id: `harvests:${homeId}`,
    getKey: (harvest) => harvest.id,
    sync: createSyncAdapter<Harvest, string>({
      table: "harvests",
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

export type HarvestsCollection = ReturnType<typeof createHarvestsCollection>;
