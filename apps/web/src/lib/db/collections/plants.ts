import type { Plant } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTs, fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Plant {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    name: row.name as string,
    species: (row.species as string | null) ?? null,
    type: (row.type as string) ?? "other",
    location: (row.location as string | null) ?? null,
    roomId: (row.roomId as string | null) ?? null,
    zone: (row.zone as string | null) ?? null,
    isEdible: Boolean(row.isEdible),
    isFixture: (row.isFixture as boolean) ?? false,
    notes: (row.notes as string | null) ?? null,
    plantedAt: fromTs(row.plantedAt),
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(plant: Partial<Plant>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (plant.id !== undefined) out.id = plant.id;
  if (plant.homeId !== undefined) out.homeId = plant.homeId;
  if (plant.name !== undefined) out.name = plant.name;
  if (plant.species !== undefined) out.species = plant.species ?? null;
  if (plant.type !== undefined) out.type = plant.type;
  if (plant.location !== undefined) out.location = plant.location ?? null;
  if (plant.roomId !== undefined) out.roomId = plant.roomId ?? null;
  if (plant.zone !== undefined) out.zone = plant.zone ?? null;
  if (plant.isEdible !== undefined) out.isEdible = plant.isEdible;
  if (plant.isFixture !== undefined) out.isFixture = plant.isFixture;
  if (plant.notes !== undefined) out.notes = plant.notes ?? null;
  if (plant.plantedAt !== undefined) out.plantedAt = toTs(plant.plantedAt);
  if (plant.createdAt !== undefined) out.createdAt = toTs(plant.createdAt);
  if (plant.updatedAt !== undefined) out.updatedAt = toTs(plant.updatedAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createPlantsCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "plants", type, rowId, data);

  return createCollection<Plant, string>({
    id: `plants:${homeId}`,
    getKey: (plant) => plant.id,
    sync: createSyncAdapter<Plant, string>({
      table: "plants",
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

export type PlantsCollection = ReturnType<typeof createPlantsCollection>;
