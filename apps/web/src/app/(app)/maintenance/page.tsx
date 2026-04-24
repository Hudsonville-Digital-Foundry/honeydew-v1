"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { Skeleton } from "@honeydew/ui";
import Link from "next/link";
import { useState } from "react";
import { useMaintenanceItems } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddItemSheet } from "./_components/add-item-sheet";
import { MaintenanceDetailSheet } from "./_components/maintenance-detail-sheet";
import { MaintenanceItemRow } from "./_components/maintenance-item-row";

const SOON_DAYS = 30;
const SKELETON_KEYS = ["s1", "s2", "s3", "s4", "s5"];

export default function MaintenancePage() {
  const { homeId } = useDb();
  const { data: items = [], isLoading } = useMaintenanceItems(homeId);
  const [selectedItem, setSelectedItem] = useState<MaintenanceItem | null>(null);

  const now = new Date();
  const soonCutoff = new Date(now.getTime() + SOON_DAYS * 24 * 60 * 60 * 1000);

  const byDueDate = (a: { nextDueAt: Date | null }, b: { nextDueAt: Date | null }) =>
    (a.nextDueAt?.getTime() ?? 0) - (b.nextDueAt?.getTime() ?? 0);

  const overdue = items.filter((i) => i.nextDueAt !== null && i.nextDueAt < now).sort(byDueDate);

  const dueSoon = items
    .filter((i) => i.nextDueAt !== null && i.nextDueAt >= now && i.nextDueAt <= soonCutoff)
    .sort(byDueDate);

  const upcoming = items
    .filter((i) => i.nextDueAt === null || i.nextDueAt > soonCutoff)
    .sort((a, b) => {
      if (!a.nextDueAt) return 1;
      if (!b.nextDueAt) return -1;
      return a.nextDueAt.getTime() - b.nextDueAt.getTime();
    });

  return (
    <div className="mx-auto max-w-4xl p-6 md:p-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Maintenance</h1>
          <p className="mt-1 text-sm font-light text-muted-foreground">
            {items.length} {items.length === 1 ? "thing" : "things"} Honeydew is tracking
            {overdue.length > 0 ? ` · ${overdue.length} overdue` : ""}
          </p>
          <Link
            href="/maintenance/history"
            className="mt-1 inline-block text-xs font-light text-muted-foreground transition-colors hover:text-primary"
          >
            View history →
          </Link>
        </div>
        <AddItemSheet />
      </div>

      {isLoading && (
        <div className="mb-8 rounded-2xl bg-card px-5 py-3 shadow-sm space-y-3">
          {SKELETON_KEYS.map((k) => (
            <Skeleton key={k} className="h-14 w-full" />
          ))}
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-foreground tracking-[-0.02em]">
            Nothing scheduled yet.
          </p>
          <p className="max-w-sm text-sm font-light text-muted-foreground">
            The HVAC filter, the smoke alarm batteries, the gutter clean — Honeydew will remember
            them for you.
          </p>
        </div>
      )}

      {overdue.length > 0 && (
        <Section title="Overdue" count={overdue.length} variant="overdue">
          {overdue.map((item) => (
            <MaintenanceItemRow
              key={item.id}
              item={item}
              isOverdue
              onClick={() => setSelectedItem(item)}
            />
          ))}
        </Section>
      )}

      {dueSoon.length > 0 && (
        <Section title="Due soon" count={dueSoon.length}>
          {dueSoon.map((item) => (
            <MaintenanceItemRow
              key={item.id}
              item={item}
              isOverdue={false}
              onClick={() => setSelectedItem(item)}
            />
          ))}
        </Section>
      )}

      {upcoming.length > 0 && (
        <Section title="Upcoming">
          {upcoming.map((item) => (
            <MaintenanceItemRow
              key={item.id}
              item={item}
              isOverdue={false}
              onClick={() => setSelectedItem(item)}
            />
          ))}
        </Section>
      )}

      {selectedItem && (
        <MaintenanceDetailSheet
          item={selectedItem}
          open={!!selectedItem}
          onOpenChange={(o) => {
            if (!o) setSelectedItem(null);
          }}
        />
      )}
    </div>
  );
}

function Section({
  title,
  count,
  variant,
  children,
}: {
  title: string;
  count?: number;
  variant?: "overdue";
  children: React.ReactNode;
}) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center gap-2">
        <h2
          className={
            variant === "overdue"
              ? "text-sm font-normal text-destructive"
              : "text-sm font-normal text-foreground"
          }
        >
          {title}
        </h2>
        {count !== undefined && (
          <span className="text-xs font-light text-muted-foreground">· {count}</span>
        )}
      </div>
      <div className="rounded-2xl bg-card px-5 shadow-sm">{children}</div>
    </section>
  );
}
