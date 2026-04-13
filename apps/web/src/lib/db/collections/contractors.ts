import type { Contractor } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTs, fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Contractor {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    name: row.name as string,
    company: (row.company as string | null) ?? null,
    phone: (row.phone as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    specialty: (row.specialty as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    lastServiceDate: fromTs(row.lastServiceDate),
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(contractor: Partial<Contractor>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (contractor.id !== undefined) out.id = contractor.id;
  if (contractor.homeId !== undefined) out.homeId = contractor.homeId;
  if (contractor.name !== undefined) out.name = contractor.name;
  if (contractor.company !== undefined) out.company = contractor.company ?? null;
  if (contractor.phone !== undefined) out.phone = contractor.phone ?? null;
  if (contractor.email !== undefined) out.email = contractor.email ?? null;
  if (contractor.specialty !== undefined) out.specialty = contractor.specialty ?? null;
  if (contractor.notes !== undefined) out.notes = contractor.notes ?? null;
  if (contractor.lastServiceDate !== undefined)
    out.lastServiceDate = toTs(contractor.lastServiceDate);
  if (contractor.createdAt !== undefined) out.createdAt = toTs(contractor.createdAt);
  if (contractor.updatedAt !== undefined) out.updatedAt = toTs(contractor.updatedAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createContractorsCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "contractors", type, rowId, data);

  return createCollection<Contractor, string>({
    id: `contractors:${homeId}`,
    getKey: (contractor) => contractor.id,
    sync: createSyncAdapter<Contractor, string>({
      table: "contractors",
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

export type ContractorsCollection = ReturnType<typeof createContractorsCollection>;
