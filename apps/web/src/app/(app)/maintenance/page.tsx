"use client";

import type { MaintenanceItem } from "@honeydew/core";
import Link from "next/link";
import { useState } from "react";
import { useMaintenanceItems } from "@/lib/db";
import { AddItemSheet } from "./_components/add-item-sheet";
import { MaintenanceDetailSheet } from "./_components/maintenance-detail-sheet";
import { MaintenanceItemRow } from "./_components/maintenance-item-row";

const SOON_DAYS = 30;

export default function MaintenancePage() {
  const { data: items } = useMaintenanceItems();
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
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Maintenance</h1>
          <p className="mt-1 text-sm font-light text-aether-text-muted">
            {items.length} {items.length === 1 ? "thing" : "things"} Honeydew is tracking
            {overdue.length > 0 ? ` · ${overdue.length} overdue` : ""}
          </p>
          <Link
            href="/maintenance/history"
            className="mt-1 inline-block text-xs font-light text-aether-text-muted transition-colors hover:text-aether-forest"
          >
            View history →
          </Link>
        </div>
        <AddItemSheet />
      </div>

      {items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-aether-text tracking-[-0.02em]">
            Nothing scheduled yet.
          </p>
          <p className="max-w-sm text-sm font-light text-aether-text-muted">
            The HVAC filter, the smoke alarm batteries, the gutter clean — Honeydew will remember them for you.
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
              ? "text-sm font-normal text-aether-overdue"
              : "text-sm font-normal text-aether-text"
          }
        >
          {title}
        </h2>
        {count !== undefined && (
          <span className="text-xs font-light text-aether-text-muted">·  {count}</span>
        )}
      </div>
      <div className="rounded-2xl bg-card px-5 whisper-lift">{children}</div>
    </section>
  );
}
