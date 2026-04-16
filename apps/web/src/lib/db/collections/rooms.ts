import type { Room } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Room {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    name: row.name as string,
    floor: (row.floor as string | null) ?? null,
    sortOrder: (row.sortOrder as number | null) ?? 0,
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(room: Partial<Room>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (room.id !== undefined) out.id = room.id;
  if (room.homeId !== undefined) out.homeId = room.homeId;
  if (room.name !== undefined) out.name = room.name;
  if (room.floor !== undefined) out.floor = room.floor ?? null;
  if (room.sortOrder !== undefined) out.sortOrder = room.sortOrder;
  if (room.createdAt !== undefined) out.createdAt = toTs(room.createdAt);
  if (room.updatedAt !== undefined) out.updatedAt = toTs(room.updatedAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createRoomsCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "rooms", type, rowId, data);

  return createCollection<Room, string>({
    id: `rooms:${homeId}`,
    getKey: (room) => room.id,
    sync: createSyncAdapter<Room, string>({
      table: "rooms",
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

export type RoomsCollection = ReturnType<typeof createRoomsCollection>;
