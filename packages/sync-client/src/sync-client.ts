import type { SyncMutation, SyncPullResponse, SyncPushRequest } from "@honeydew/core";

export type SyncStatus = "idle" | "syncing" | "error" | "offline";

export interface SyncClientOptions {
  /** Base URL of the sync engine (e.g. https://sync.honeydew.app) */
  syncUrl: string;
  /** Unique identifier for this client/device */
  clientId: string;
  /** Home ID to sync */
  homeId: string;
  /** Auth token for API requests */
  getAuthToken: () => Promise<string>;
  /** Called when mutations are received from the server */
  onPull: (mutations: SyncMutation[]) => void;
  /** Called when sync status changes */
  onStatusChange?: (status: SyncStatus) => void;
}

/**
 * Client-side sync engine that communicates with the Durable Object-backed sync API.
 * Handles push/pull of mutations and maintains a pending mutation queue for offline support.
 */
export class SyncClient {
  private options: SyncClientOptions;
  private pendingMutations: SyncMutation[] = [];
  private lastSyncTimestamp = 0;
  private status: SyncStatus = "idle";
  private ws: WebSocket | null = null;

  constructor(options: SyncClientOptions) {
    this.options = options;
  }

  /** Push local mutations to the sync engine */
  async push(mutations: SyncMutation[]): Promise<void> {
    this.pendingMutations.push(...mutations);

    if (!navigator.onLine) {
      this.setStatus("offline");
      return;
    }

    try {
      this.setStatus("syncing");
      const token = await this.options.getAuthToken();
      const body: SyncPushRequest = {
        mutations: this.pendingMutations,
        clientId: this.options.clientId,
      };

      const res = await fetch(`${this.options.syncUrl}/sync/${this.options.homeId}/push`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error(`Push failed: ${res.status}`);

      this.pendingMutations = [];
      this.setStatus("idle");
    } catch {
      this.setStatus("error");
    }
  }

  /** Pull remote mutations since last sync */
  async pull(): Promise<void> {
    if (!navigator.onLine) {
      this.setStatus("offline");
      return;
    }

    try {
      this.setStatus("syncing");
      const token = await this.options.getAuthToken();
      const res = await fetch(
        `${this.options.syncUrl}/sync/${this.options.homeId}/pull?since=${this.lastSyncTimestamp}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!res.ok) throw new Error(`Pull failed: ${res.status}`);

      const data: SyncPullResponse = await res.json();
      this.lastSyncTimestamp = data.lastSyncTimestamp;
      this.options.onPull(data.mutations);
      this.setStatus("idle");
    } catch {
      this.setStatus("error");
    }
  }

  /** Connect WebSocket for real-time sync */
  async connect(): Promise<void> {
    const token = await this.options.getAuthToken();
    const wsUrl = this.options.syncUrl.replace(/^http/, "ws");
    this.ws = new WebSocket(`${wsUrl}/sync/${this.options.homeId}/ws?token=${token}`);

    this.ws.onmessage = (event: MessageEvent) => {
      const data = JSON.parse(event.data);
      if (data.type === "mutations") {
        this.options.onPull(data.mutations);
        this.lastSyncTimestamp = data.timestamp;
      }
    };

    this.ws.onclose = () => {
      this.setStatus("offline");
    };
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  getPendingCount(): number {
    return this.pendingMutations.length;
  }

  private setStatus(status: SyncStatus): void {
    this.status = status;
    this.options.onStatusChange?.(status);
  }
}
