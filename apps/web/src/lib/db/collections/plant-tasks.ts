import type { PlantTask } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): PlantTask {
  return {
    id: row.id as string,
    plantId: row.plantId as string,
    taskId: row.taskId as string,
    homeId: row.homeId as string,
    createdAt: fromTsRequired(row.createdAt),
  };
}

function serialize(link: Partial<PlantTask>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (link.id !== undefined) out.id = link.id;
  if (link.plantId !== undefined) out.plantId = link.plantId;
  if (link.taskId !== undefined) out.taskId = link.taskId;
  if (link.homeId !== undefined) out.homeId = link.homeId;
  if (link.createdAt !== undefined) out.createdAt = toTs(link.createdAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createPlantTasksCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (type: "insert" | "delete", rowId: string, data: Record<string, unknown> | null) =>
    pushMutation(client, clientId, "plant_tasks", type, rowId, data);

  return createCollection<PlantTask, string>({
    id: `plant_tasks:${homeId}`,
    getKey: (link) => link.id,
    sync: createSyncAdapter<PlantTask, string>({
      table: "plant_tasks",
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

export type PlantTasksCollection = ReturnType<typeof createPlantTasksCollection>;
