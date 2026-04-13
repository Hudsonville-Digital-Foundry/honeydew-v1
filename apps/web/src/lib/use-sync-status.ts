"use client";

import type { SyncStatus } from "@honeydew/sync-client";
import { useEffect, useState } from "react";

/**
 * Hook to track sync status. For now returns a simple online/offline state.
 * Will be wired to the real SyncClient once the Durable Objects backend is ready.
 */
export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>("idle");

  useEffect(() => {
    const handleOnline = () => setStatus("idle");
    const handleOffline = () => setStatus("offline");

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if (!navigator.onLine) setStatus("offline");

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return status;
}
