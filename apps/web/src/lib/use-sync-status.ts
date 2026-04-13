"use client";

import type { SyncStatus } from "@honeydew/sync-client";
import { useEffect, useState } from "react";
import { useDb } from "./db";

/**
 * Returns the current sync status from the shared SyncClient.
 * Reflects online/offline state, pending mutations, and push errors.
 */
export function useSyncStatus(): SyncStatus {
  const { client } = useDb();
  const [status, setStatus] = useState<SyncStatus>(() => client.getStatus());

  useEffect(() => {
    setStatus(client.getStatus());
    return client.onStatusChange(setStatus);
  }, [client]);

  return status;
}
