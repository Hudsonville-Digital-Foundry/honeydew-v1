import type { SyncMutation, SyncPushRequest } from "@honeydew/core";

export type SyncStatus = "idle" | "syncing" | "error" | "offline";

export interface SyncClientOptions {
  /** Base URL of the sync engine (e.g. https://sync.honeydew.app) */
  syncEngineUrl: string;
  /** Unique identifier for this client/device — one per browser tab */
  clientId: string;
  /** Home ID to sync */
  homeId: string;
  /** Returns a fresh Better Auth session token. Called before each new connection. */
  getAuthToken: () => Promise<string>;
}

type WsMessage = {
  type: string;
  mutations: SyncMutation[];
  timestamp?: number;
};

/**
 * Manages the transport layer between the web app and HomeSyncDO.
 *
 * Responsibilities:
 * - WebSocket connection with exponential-backoff reconnection
 * - Pending mutation queue that drains automatically when back online
 * - Online/offline detection via browser events
 * - Status broadcasting to subscribers (used by useSyncStatus)
 * - Message broadcasting to subscribers (used by sync adapters)
 *
 * One instance per home session, shared across all TanStack DB collections.
 */
export class SyncClient {
  private _status: SyncStatus = "idle";
  private _ws: WebSocket | null = null;
  private _closed = false;
  private _pendingMutations: SyncMutation[] = [];
  private _reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private _reconnectDelay = 1000;
  private _statusListeners = new Set<(s: SyncStatus) => void>();
  private _messageListeners = new Set<(msg: WsMessage) => void>();
  private _authToken: string | null = null;

  constructor(private opts: SyncClientOptions) {}

  /**
   * Start the WebSocket connection and register online/offline listeners.
   * Call this once from a useEffect — it is safe to call connect/disconnect multiple times.
   */
  connect(): void {
    this._authToken = null;
    this._closed = false;
    window.addEventListener("online", this._handleOnline);
    window.addEventListener("offline", this._handleOffline);
    if (!navigator.onLine) {
      this._setStatus("offline");
    } else {
      this._connectWs();
    }
  }

  /** Tear down WebSocket and listeners. */
  disconnect(): void {
    this._closed = true;
    if (this._reconnectTimer !== null) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    this._ws?.close();
    this._ws = null;
    window.removeEventListener("online", this._handleOnline);
    window.removeEventListener("offline", this._handleOffline);
  }

  /**
   * Push mutations to the sync engine.
   * When offline, mutations are queued and flushed automatically on reconnect.
   */
  async push(mutations: SyncMutation[]): Promise<void> {
    if (!navigator.onLine) {
      this._pendingMutations.push(...mutations);
      this._setStatus("offline");
      return;
    }

    this._setStatus("syncing");
    try {
      await this._flush([...this._pendingMutations, ...mutations]);
      this._pendingMutations = [];
      this._setStatus("idle");
    } catch (err) {
      this._pendingMutations.push(...mutations);
      this._setStatus("error");
      throw err;
    }
  }

  /** Subscribe to status changes. Returns an unsubscribe function. */
  onStatusChange(cb: (s: SyncStatus) => void): () => void {
    this._statusListeners.add(cb);
    return () => this._statusListeners.delete(cb);
  }

  /**
   * Subscribe to raw WebSocket messages.
   * Sync adapters use this to receive remote mutations for their table.
   * Returns an unsubscribe function.
   */
  onMessage(cb: (msg: WsMessage) => void): () => void {
    this._messageListeners.add(cb);
    return () => this._messageListeners.delete(cb);
  }

  getStatus(): SyncStatus {
    return this._status;
  }

  getPendingCount(): number {
    return this._pendingMutations.length;
  }

  // ─── Private ────────────────────────────────────────────────────────────────

  private async _getToken(): Promise<string> {
    if (!this._authToken) {
      this._authToken = await this.opts.getAuthToken();
    }
    return this._authToken;
  }

  private async _connectWs(): Promise<void> {
    if (this._closed) return;

    const token = await this._getToken();
    const wsBase = this.opts.syncEngineUrl.replace(/^http/, "ws");
    const url = `${wsBase}/sync/${this.opts.homeId}/ws?clientId=${this.opts.clientId}&token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    this._ws = ws;

    ws.onopen = () => {
      this._reconnectDelay = 1000; // reset backoff on successful connection
      if (this._pendingMutations.length > 0) {
        this._drainPending();
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as WsMessage;
        for (const cb of this._messageListeners) cb(msg);
      } catch {
        // malformed message — ignore
      }
    };

    ws.onclose = () => {
      if (this._ws === ws) this._ws = null;
      if (!this._closed && navigator.onLine) {
        this._scheduleReconnect();
      }
    };
  }

  private _scheduleReconnect(): void {
    this._reconnectTimer = setTimeout(async () => {
      this._reconnectTimer = null;
      this._authToken = null;
      try {
        await this._connectWs();
      } catch {
        this._scheduleReconnect();
        return;
      }
      // Exponential backoff capped at 30s
      this._reconnectDelay = Math.min(this._reconnectDelay * 2, 30_000);
    }, this._reconnectDelay);
  }

  private _handleOnline = (): void => {
    this._setStatus("idle");
    this._authToken = null;
    this._connectWs();
    if (this._pendingMutations.length > 0) {
      this._drainPending();
    }
  };

  private _handleOffline = (): void => {
    this._setStatus("offline");
  };

  private async _drainPending(): Promise<void> {
    if (this._pendingMutations.length === 0) return;
    this._setStatus("syncing");
    try {
      await this._flush(this._pendingMutations);
      this._pendingMutations = [];
      this._setStatus("idle");
    } catch {
      this._setStatus("error");
    }
  }

  private async _flush(mutations: SyncMutation[]): Promise<void> {
    const body: SyncPushRequest = {
      mutations,
      clientId: this.opts.clientId,
    };
    const token = await this._getToken();
    const res = await fetch(`${this.opts.syncEngineUrl}/sync/${this.opts.homeId}/push`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (res.status === 401) {
      this._setStatus("error");
      // Auth token invalid or session expired — clear cached token so the next
      // attempt fetches a fresh one, but don't retry this mutation batch.
      this._authToken = null;
      throw new Error("Sync push unauthorized (401) — session may have expired");
    }
    if (!res.ok) {
      throw new Error(`Sync push failed (${res.status}): ${await res.text()}`);
    }
  }

  private _setStatus(status: SyncStatus): void {
    if (this._status === status) return;
    this._status = status;
    for (const cb of this._statusListeners) cb(status);
  }
}
