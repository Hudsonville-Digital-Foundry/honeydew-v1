"use client";

import { useEffect, useState } from "react";

type FounderSpots = { available: number; cap: number };

const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_ORIGIN?.replace(/\/$/, "") ?? "https://api.honeydewdone.app";

export function FounderCounter() {
  const [spots, setSpots] = useState<FounderSpots | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_ORIGIN}/v1/billing/founder-spots`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<FounderSpots>) : null))
      .then((data) => {
        if (!cancelled && data) setSpots(data);
      })
      .catch(() => {
        // Silent — the section copy still works without a live count.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!spots || spots.available <= 0) return null;

  return (
    <span className="font-mono text-[11px] uppercase tracking-widest text-primary">
      {spots.available} of {spots.cap} spots left
    </span>
  );
}
