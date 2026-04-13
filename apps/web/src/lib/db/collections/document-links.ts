import type { DocumentLink } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): DocumentLink {
  return {
    id: row.id as string,
    documentId: row.documentId as string,
    entityType: row.entityType as DocumentLink["entityType"],
    entityId: row.entityId as string,
    homeId: row.homeId as string,
    createdAt: fromTsRequired(row.createdAt),
  };
}

function serialize(link: Partial<DocumentLink>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (link.id !== undefined) out.id = link.id;
  if (link.documentId !== undefined) out.documentId = link.documentId;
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

export function createDocumentLinksCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "document_links", type, rowId, data);

  return createCollection<DocumentLink, string>({
    id: `document_links:${homeId}`,
    getKey: (link) => link.id,
    sync: createSyncAdapter<DocumentLink, string>({
      table: "document_links",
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

export type DocumentLinksCollection = ReturnType<typeof createDocumentLinksCollection>;
