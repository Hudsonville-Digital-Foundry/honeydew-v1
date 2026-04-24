"use client";

import Link from "next/link";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { useWarranties } from "@/lib/hooks";

const DAY_MS = 24 * 60 * 60 * 1000;
const YEAR_DAYS = 365;
const MAX_WINDOW_YEARS = 20;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function WarrantyRunway({ homeId }: { homeId: string }) {
  const { data: warranties = [] } = useWarranties(homeId);
  const now = new Date();

  const rows = [...warranties]
    .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime())
    .slice(0, 5);

  return (
    <KodamaCard className="p-0">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <MSym name="verified" size={16} className="text-muted-foreground" />
          <span className="text-sm text-foreground">Warranty runway</span>
        </div>
        <Link
          href="/inventory"
          className="text-[11px] text-muted-foreground hover:text-primary"
        >
          Inventory →
        </Link>
      </div>

      <div className="px-5 pb-5">
        {rows.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            No warranties tracked yet.
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
              <span>today</span>
              <span className="flex gap-8">
                <span>+1y</span>
                <span>+5y</span>
                <span>+20y</span>
              </span>
            </div>
            <div className="space-y-2">
              {rows.map((w) => {
                const expires = new Date(w.expiresAt);
                const daysRemaining = Math.max(
                  0,
                  Math.round((expires.getTime() - now.getTime()) / DAY_MS),
                );
                const yearsRemaining = daysRemaining / YEAR_DAYS;
                const pct = clamp(
                  (daysRemaining / (MAX_WINDOW_YEARS * YEAR_DAYS)) * 100,
                  3,
                  100,
                );
                const tone: "warning" | "primary" | "muted" =
                  daysRemaining < YEAR_DAYS
                    ? "warning"
                    : yearsRemaining > 5
                      ? "primary"
                      : "muted";
                const monthLabel = expires.toLocaleDateString("en-US", { month: "short" });
                const yearLabel = String(expires.getFullYear()).slice(2);
                const rightLabel =
                  daysRemaining < YEAR_DAYS
                    ? "soon"
                    : `${Math.round(yearsRemaining)}y left`;
                return (
                  <div key={w.id} className="flex items-center gap-3">
                    <span className="w-36 shrink-0 truncate text-xs text-foreground">
                      {w.name}
                    </span>
                    <div className="relative h-5 flex-1 overflow-hidden rounded-md bg-background">
                      <div
                        className="absolute inset-y-0 left-0 flex items-center px-2"
                        style={{
                          width: `${pct}%`,
                          background:
                            tone === "primary"
                              ? "oklch(0.6657 0.1050 118.9078 / 0.35)"
                              : tone === "warning"
                                ? "oklch(0.72 0.10 65 / 0.3)"
                                : "oklch(0.69 0.04 59 / 0.22)",
                        }}
                      >
                        <span className="font-mono text-[10px] text-foreground/70">
                          {monthLabel} '{yearLabel}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`w-16 shrink-0 text-right text-[11px] ${
                        tone === "warning"
                          ? "text-warning-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {rightLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </KodamaCard>
  );
}
