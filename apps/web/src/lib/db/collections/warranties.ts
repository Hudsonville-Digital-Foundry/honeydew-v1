import type { Warranty } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Warranty {
  return {
    id: row.id as string,
    inventoryItemId: row.inventoryItemId as string,
    homeId: row.homeId as string,
    name: row.name as string,
    provider: (row.provider as string | null) ?? null,
    expiresAt: fromTsRequired(row.expiresAt),
    documentId: (row.documentId as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(item: Partial<Warranty>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (item.id !== undefined) out.id = item.id;
  if (item.inventoryItemId !== undefined) out.inventoryItemId = item.inventoryItemId;
  if (item.homeId !== undefined) out.homeId = item.homeId;
  if (item.name !== undefined) out.name = item.name;
  if (item.provider !== undefined) out.provider = item.provider ?? null;
  if (item.expiresAt !== undefined) out.expiresAt = toTs(item.expiresAt);
  if (item.documentId !== undefined) out.documentId = item.documentId ?? null;
  if (item.notes !== undefined) out.notes = item.notes ?? null;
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

export function createWarrantiesCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "warranties", type, rowId, data);

  return createCollection<Warranty, string>({
    id: `warranties:${homeId}`,
    getKey: (item) => item.id,
    sync: createSyncAdapter<Warranty, string>({
      table: "warranties",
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

export type WarrantiesCollection = ReturnType<typeof createWarrantiesCollection>;
