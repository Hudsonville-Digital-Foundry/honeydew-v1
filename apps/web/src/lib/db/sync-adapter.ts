import type { SyncMutation } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import type { SyncConfig } from "@tanstack/db";

type SyncAdapterOptions<T extends object> = {
  /** Table name in the DO state store (e.g. "tasks", "maintenance_items") */
  table: string;
  /** Shared SyncClient for this home session */
  client: SyncClient;
  /** URL of the sync engine, needed for the initial state fetch */
  syncEngineUrl: string;
  homeId: string;
  /** Convert a raw DO storage row into a typed domain object */
  deserialize: (row: Record<string, unknown>) => T;
};

/**
 * Creates a TanStack DB SyncConfig backed by the SyncClient.
 *
 * - Initial state: fetched once from /sync/{homeId}/state on collection start
 * - Live updates: received via the shared SyncClient WebSocket
 *
 * The SyncClient handles reconnection, offline queuing, and status — this
 * adapter only needs to translate incoming messages into TanStack DB writes.
 */
export function createSyncAdapter<T extends object, TKey extends string | number = string>(
  options: SyncAdapterOptions<T>,
): SyncConfig<T, TKey> {
  const { table, client, syncEngineUrl, homeId, deserialize } = options;

  return {
    // DO sends the full merged row after LWW resolution
    rowUpdateMode: "full",
    sync: ({ begin, write, commit, markReady }) => {
      async function loadInitialState() {
        const res = await fetch(`${syncEngineUrl}/sync/${homeId}/state`);
        if (!res.ok) {
          throw new Error(`State fetch failed: ${res.status}`);
        }
        const state = (await res.json()) as Record<string, Record<string, Record<string, unknown>>>;
        const tableData = state[table] ?? {};

        begin();
        for (const row of Object.values(tableData)) {
          // key is derived by getKey(item) inside the collection
          write({ value: deserialize(row), type: "insert" });
        }
        commit();
        markReady();
      }

      // Subscribe to remote mutations broadcast by SyncClient
      const unsubMessage = client.onMessage((msg) => {
        if (msg.type !== "mutations") return;

        const relevant = (msg.mutations as SyncMutation[]).filter((m) => m.table === table);
        if (relevant.length === 0) return;

        begin({ immediate: true });
        for (const mut of relevant) {
          if (mut.type === "delete") {
            write({ key: mut.rowId as TKey, type: "delete" });
          } else if (mut.data) {
            write({
              value: deserialize(mut.data),
              type: mut.type as "insert" | "update",
            });
          }
        }
        commit();
      });

      loadInitialState().catch((err) => console.error("[sync] Initial load failed", err));

      return () => unsubMessage();
    },
  };
}
