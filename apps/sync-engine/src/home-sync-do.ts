import { DurableObject } from "cloudflare:workers";
import type { SyncMutation, SyncPullResponse, SyncPushRequest } from "@honeydew/core";

/**
 * HomeSyncDO — Durable Object that owns the authoritative state for a single "home".
 *
 * This is the core of the sync POC. Each home gets its own DO instance that:
 * 1. Stores mutations in chronological order
 * 2. Accepts pushes from clients with new mutations
 * 3. Resolves conflicts using field-level last-write-wins (LWW)
 * 4. Serves pulls to clients requesting changes since a timestamp
 * 5. Broadcasts changes to connected WebSocket clients in real-time
 */
export class HomeSyncDO extends DurableObject {

  /**
   * Handle incoming HTTP requests routed from the Hono worker.
   * Paths are relative (the /sync/:homeId prefix is stripped by the router).
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // WebSocket upgrade for real-time sync
    if (path === "/ws") {
      return this.handleWebSocket(request);
    }

    // Push mutations from a client
    if (path === "/push" && request.method === "POST") {
      return this.handlePush(request);
    }

    // Pull mutations since a given timestamp
    if (path === "/pull" && request.method === "GET") {
      return this.handlePull(url);
    }

    // Get current state snapshot (for debugging / initial load)
    if (path === "/state" && request.method === "GET") {
      return this.handleGetState();
    }

    return new Response("Not found", { status: 404 });
  }

  /**
   * Accept a push of mutations from a client.
   * Applies field-level LWW conflict resolution and stores the winning writes.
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
      }
    }

    // Broadcast accepted mutations to all connected WebSocket clients
    // (except the one that sent them)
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

  /**
   * Serve mutations since a given timestamp.
   */
  private async handlePull(url: URL): Promise<Response> {
    const since = Number(url.searchParams.get("since") ?? "0");
    const mutations = await this.getMutationsSince(since);

    const response: SyncPullResponse = {
      mutations,
      lastSyncTimestamp: Date.now(),
    };

    return Response.json(response);
  }

  /**
   * Return the current materialized state of all entities.
   * Useful for initial load and debugging.
   */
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

  /**
   * Upgrade to WebSocket for real-time push notifications.
   * Uses the Hibernation API — clientId is stored on the socket itself
   * so it survives DO hibernation between requests.
   */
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
        // Entity already exists — treat as update instead
        mutation = { ...mutation, type: "update" };
      } else {
        // Store the new entity and its field timestamps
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
      if (!existing) return null; // Can't update what doesn't exist

      const fieldTimestamps = (await this.ctx.storage.get<Record<string, number>>(metaKey)) ?? {};

      // Field-level LWW: only accept fields whose timestamp is newer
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

      // Only delete if the delete timestamp is newer than all field updates
      if (mutation.timestamp > latestFieldTime) {
        await this.ctx.storage.delete(entityKey);
        await this.ctx.storage.delete(metaKey);
        return mutation;
      }
      return null;
    }

    return null;
  }

  /**
   * Store a mutation in the log for pull replay.
   */
  private async storeMutation(mutation: SyncMutation): Promise<void> {
    const key = `log:${mutation.timestamp}:${mutation.id}`;
    await this.ctx.storage.put(key, mutation);
  }

  /**
   * Retrieve all mutations since a given timestamp.
   */
  private async getMutationsSince(since: number): Promise<SyncMutation[]> {
    const entries = await this.ctx.storage.list<SyncMutation>({
      prefix: "log:",
      start: `log:${since + 1}`,
    });

    return Array.from(entries.values());
  }

  /**
   * Broadcast a message to all connected WebSocket clients,
   * optionally excluding a specific client.
   * Uses ctx.getWebSockets() so it works after DO hibernation.
   */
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
