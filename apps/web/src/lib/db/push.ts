import type { SyncMutation } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";

/**
 * Builds a SyncMutation and hands it to the SyncClient for push.
 * The client handles online/offline queuing and retry automatically.
 */
export async function pushMutation(
  client: SyncClient,
  clientId: string,
  table: string,
  type: "insert" | "update" | "delete",
  rowId: string,
  data: Record<string, unknown> | null,
): Promise<void> {
  const mutation: SyncMutation = {
    id: crypto.randomUUID(),
    table,
    type,
    rowId,
    data,
    timestamp: Date.now(),
    clientId,
  };

  await client.push([mutation]);
}
