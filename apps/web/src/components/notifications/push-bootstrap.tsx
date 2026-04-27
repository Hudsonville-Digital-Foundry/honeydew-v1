"use client";

import { useEffect } from "react";
import { isPushSupported } from "@/lib/push";

/**
 * Registers the push service worker on mount in the authenticated layout.
 * Does NOT request permission — that only happens when the user explicitly
 * enables push from notification settings.
 */
export function PushBootstrap() {
  useEffect(() => {
    if (!isPushSupported()) return;
    navigator.serviceWorker.getRegistration("/sw.js").then((existing) => {
      if (existing) {
        // Long sessions hold the same SW for hours; pull a fresh copy in case
        // we shipped a new version while the tab was open.
        existing.update().catch(() => {});
        return;
      }
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // SW registration failures are fine — user just won't get push.
      });
    });
  }, []);
  return null;
}
