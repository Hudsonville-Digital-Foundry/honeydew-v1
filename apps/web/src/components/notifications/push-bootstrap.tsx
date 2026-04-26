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
      if (!existing) {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          // SW registration failures are fine — user just won't get push.
        });
      }
    });
  }, []);
  return null;
}
