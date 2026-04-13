import type { ContractorLink } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): ContractorLink {
  return {
    id: row.id as string,
    contractorId: row.contractorId as string,
    entityType: row.entityType as ContractorLink["entityType"],
    entityId: row.entityId as string,
    homeId: row.homeId as string,
    createdAt: fromTsRequired(row.createdAt),
  };
}

function serialize(link: Partial<ContractorLink>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (link.id !== undefined) out.id = link.id;
  if (link.contractorId !== undefined) out.contractorId = link.contractorId;
  if (link.entityType !== undefined) out.entityType = link.entityType;
  if (link.entityId !== undefined) out.entityId = link.entityId;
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

export function createContractorLinksCollection({
  homeId,
  clientId,
  syncEngineUrl,
  client,
}: Options) {
  const push = (
    type: "insert" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "contractor_links", type, rowId, data);

  return createCollection<ContractorLink, string>({
    id: `contractor_links:${homeId}`,
    getKey: (link) => link.id,
    sync: createSyncAdapter<ContractorLink, string>({
      table: "contractor_links",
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

export type ContractorLinksCollection = ReturnType<typeof createContractorLinksCollection>;
