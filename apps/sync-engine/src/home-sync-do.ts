import { DurableObject } from "cloudflare:workers";
import type { SyncMutation, SyncPullResponse, SyncPushRequest } from "@honeydew/core";
import * as schema from "@honeydew/db";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

interface Env {
  DB: D1Database;
}

// biome-ignore lint/suspicious/noExplicitAny: dynamic table dispatch
const TABLE_MAP: Record<string, any> = {
  rooms: schema.rooms,
  inventory_items: schema.inventoryItems,
  maintenance_items: schema.maintenanceItems,
  maintenance_completions: schema.maintenanceCompletions,
  contractors: schema.contractors,
  contractor_links: schema.contractorLinks,
  tasks: schema.tasks,
  plants: schema.plants,
  plant_tasks: schema.plantTasks,
  harvests: schema.harvests,
  warranties: schema.warranties,
  document_links: schema.documentLinks,
};

/**
 * HomeSyncDO — Durable Object that owns the authoritative state for a single "home".
 *
 * This is the core of the sync POC. Each home gets its own DO instance that:
 * 1. Stores mutations in chronological order
 * 2. Accepts pushes from clients with new mutations
 * 3. Resolves conflicts using field-level last-write-wins (LWW)
 * 4. Serves pulls to clients requesting changes since a timestamp
 * 5. Broadcasts changes to connected WebSocket clients in real-time
 * 6. Writes accepted mutations to D1 for cross-device persistence
 */
export class HomeSyncDO extends DurableObject<Env> {
  /**
   * Handle incoming HTTP requests routed from the Hono worker.
   * Paths are relative (the /sync/:homeId prefix is stripped by the router).
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/ws") {
      return this.handleWebSocket(request);
    }

    if (path === "/push" && request.method === "POST") {
      return this.handlePush(request);
    }

    if (path === "/pull" && request.method === "GET") {
      return this.handlePull(url);
    }

    if (path === "/state" && request.method === "GET") {
      return this.handleGetState();
    }

    return new Response("Not found", { status: 404 });
  }

  /**
   * Accept a push of mutations from a client.
   * Applies field-level LWW conflict resolution, stores the winning writes
   * in DO storage, writes them to D1, then broadcasts to connected clients.
   */
  private async handlePush(request: Request): Promise<Response> {
    const body: SyncPushRequest = await request.json();
    const { mutations, clientId } = body;

    const accepted: SyncMutation[] = [];

    for (const mutation of mutations) {
      const resolved = await this.resolveMutation(mutation);
      if (resolved) {
        accepted.push(resolved);
        await this.storeMutation(resolved);
        await this.writeToD1(resolved).catch((err) => {
          console.error(
            `[HomeSyncDO] D1 write failed for ${resolved.table}:${resolved.rowId}`,
            err,
          );
        });
      }
    }

    if (accepted.length > 0) {
      this.broadcast(
        JSON.stringify({
          type: "mutations",
          mutations: accepted,
          timestamp: Date.now(),
        }),
        clientId,
      );
    }

    return Response.json({
      accepted: accepted.length,
      timestamp: Date.now(),
    });
  }

  private async handlePull(url: URL): Promise<Response> {
    const since = Number(url.searchParams.get("since") ?? "0");
    const mutations = await this.getMutationsSince(since);

    const response: SyncPullResponse = {
      mutations,
      lastSyncTimestamp: Date.now(),
    };

    return Response.json(response);
  }

  private async handleGetState(): Promise<Response> {
    const state: Record<string, Record<string, unknown>> = {};
    const entries = await this.ctx.storage.list<Record<string, unknown>>({ prefix: "entity:" });

    for (const [key, value] of entries) {
      const [, table, rowId] = key.split(":");
      if (!state[table]) state[table] = {};
      state[table][rowId] = value;
    }

    return Response.json(state);
  }

  private handleWebSocket(_request: Request): Response {
    const url = new URL(_request.url);
    const clientId = url.searchParams.get("clientId") ?? "unknown";

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ clientId });

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    ws.close();
  }

  async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    ws.close();
  }

  /**
   * Field-level LWW conflict resolution.
   *
   * For inserts: accept if the entity doesn't exist yet.
   * For updates: merge fields, keeping the latest timestamp per field.
   * For deletes: accept if timestamp is newer than the entity's last update.
   */
  private async resolveMutation(mutation: SyncMutation): Promise<SyncMutation | null> {
    const entityKey = `entity:${mutation.table}:${mutation.rowId}`;
    const metaKey = `meta:${mutation.table}:${mutation.rowId}`;

    if (mutation.type === "insert") {
      const existing = await this.ctx.storage.get(entityKey);
      if (existing) {
        mutation = { ...mutation, type: "update" };
      } else {
        await this.ctx.storage.put(entityKey, mutation.data);
        const fieldTimestamps: Record<string, number> = {};
        if (mutation.data) {
          for (const field of Object.keys(mutation.data)) {
            fieldTimestamps[field] = mutation.timestamp;
          }
        }
        await this.ctx.storage.put(metaKey, fieldTimestamps);
        return mutation;
      }
    }

    if (mutation.type === "update") {
      const existing = await this.ctx.storage.get<Record<string, unknown>>(entityKey);
      if (!existing) return null;

      const fieldTimestamps = (await this.ctx.storage.get<Record<string, number>>(metaKey)) ?? {};

      const merged = { ...existing };
      const updatedTimestamps = { ...fieldTimestamps };
      let hasChanges = false;

      if (mutation.data) {
        for (const [field, value] of Object.entries(mutation.data)) {
          const existingTimestamp = fieldTimestamps[field] ?? 0;
          if (mutation.timestamp > existingTimestamp) {
            merged[field] = value;
            updatedTimestamps[field] = mutation.timestamp;
            hasChanges = true;
          }
        }
      }

      if (!hasChanges) return null;

      await this.ctx.storage.put(entityKey, merged);
      await this.ctx.storage.put(metaKey, updatedTimestamps);

      return { ...mutation, data: merged };
    }

    if (mutation.type === "delete") {
      const metaTimestamps = await this.ctx.storage.get<Record<string, number>>(metaKey);
      const latestFieldTime = metaTimestamps ? Math.max(...Object.values(metaTimestamps)) : 0;

      if (mutation.timestamp > latestFieldTime) {
        await this.ctx.storage.delete(entityKey);
        await this.ctx.storage.delete(metaKey);
        return mutation;
      }
      return null;
    }

    return null;
  }

  private async storeMutation(mutation: SyncMutation): Promise<void> {
    const key = `log:${mutation.timestamp}:${mutation.id}`;
    await this.ctx.storage.put(key, mutation);
  }

  private async getMutationsSince(since: number): Promise<SyncMutation[]> {
    const entries = await this.ctx.storage.list<SyncMutation>({
      prefix: "log:",
      start: `log:${since + 1}`,
    });

    return Array.from(entries.values());
  }

  /**
   * Write an accepted, LWW-resolved mutation to D1.
   * Mutation data uses camelCase keys with dates as Unix ms numbers.
   * Drizzle expects Date objects for timestamp columns, so fields ending
   * in "At" or "Date" are converted before the write.
   */
  private async writeToD1(mutation: SyncMutation): Promise<void> {
    // biome-ignore lint/suspicious/noExplicitAny: dynamic table dispatch
    const table: any = TABLE_MAP[mutation.table];
    if (!table) return;

    const db = drizzle(this.env.DB, { schema });

    if (mutation.type === "delete") {
      await db.delete(table).where(eq(table.id, mutation.rowId));
      return;
    }

    if (!mutation.data) return;

    // Convert numeric Unix-ms timestamps to Date objects for Drizzle
    const prepared: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(mutation.data)) {
      prepared[key] =
        typeof value === "number" && (key.endsWith("At") || key.endsWith("Date"))
          ? new Date(value)
          : value;
    }

    if (mutation.type === "insert") {
      const { id: _insertId, ...insertSet } = prepared;
      await db
        .insert(table)
        .values(prepared)
        .onConflictDoUpdate({ target: table.id, set: insertSet });
      return;
    }

    // update — set all merged fields except id
    const { id: _updateId, ...updateSet } = prepared;
    await db.update(table).set(updateSet).where(eq(table.id, mutation.rowId));
  }

  private broadcast(message: string, excludeClientId?: string): void {
    for (const ws of this.ctx.getWebSockets()) {
      const { clientId } = ws.deserializeAttachment() ?? {};
      if (excludeClientId && clientId === excludeClientId) continue;
      try {
        ws.send(message);
      } catch {
        // socket already closed
      }
    }
  }
}
