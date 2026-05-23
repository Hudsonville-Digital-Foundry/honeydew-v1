"use client";

import Link from "next/link";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { useContractors } from "@/lib/hooks";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatLast(date: Date | null, notes: string | null): string {
  if (!date) return "Never · new lead";
  const d = new Date(date);
  const month = d.toLocaleDateString("en-US", { month: "short" });
  const trimmedNotes = notes?.trim().slice(0, 24);
  return trimmedNotes ? `${month} · ${trimmedNotes}` : month;
}

export function ContractorsCard({ homeId }: { homeId: string }) {
  const { data: contractors = [] } = useContractors(homeId);
  const rows = [...contractors]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  return (
    <KodamaCard className="p-0">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
        <div className="flex items-center gap-2">
          <MSym name="handyman" size={16} className="text-muted-foreground" />
          <span className="text-sm text-foreground">Contractors</span>
        </div>
        <Link href="/contractors" className="text-[11px] text-muted-foreground hover:text-primary">
          Rolodex →
        </Link>
      </div>
      {rows.length === 0 ? (
        <div className="px-4 pb-4 text-sm text-muted-foreground sm:px-5 sm:pb-5">
          No contractors saved yet.{" "}
          <Link href="/contractors" className="text-primary hover:underline">
            Add one
          </Link>
          .
        </div>
      ) : (
        <div className="divide-y divide-border/40 px-4 pb-4 sm:px-5">
          {rows.map((c) => (
            <Link
              key={c.id}
              href="/contractors"
              className="flex items-center gap-3 py-3 transition-colors hover:bg-secondary/60"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-mono text-[11px] font-medium text-accent-foreground">
                {initials(c.name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-foreground">{c.name}</div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {c.specialty ?? "General"} · {formatLast(c.lastServiceDate, c.notes)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <span key={i} className="h-1.5 w-1.5 rounded-full bg-border/60" />
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </KodamaCard>
  );
}
