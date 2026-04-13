"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { Separator } from "@honeydew/ui";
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
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Maintenance</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {items.length} items · {overdue.length} overdue
          </p>
        </div>
        <AddItemSheet />
      </div>

      {items.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-sm">No maintenance items yet.</p>
          <p className="text-sm">Add your first item to get started.</p>
        </div>
      )}

      {overdue.length > 0 && (
        <Section title="Overdue" count={overdue.length} variant="overdue">
          {overdue.map((item, i) => (
            <div key={item.id}>
              {i > 0 && <Separator />}
              <MaintenanceItemRow item={item} isOverdue onClick={() => setSelectedItem(item)} />
            </div>
          ))}
        </Section>
      )}

      {dueSoon.length > 0 && (
        <Section title="Due soon" count={dueSoon.length}>
          {dueSoon.map((item, i) => (
            <div key={item.id}>
              {i > 0 && <Separator />}
              <MaintenanceItemRow
                item={item}
                isOverdue={false}
                onClick={() => setSelectedItem(item)}
              />
            </div>
          ))}
        </Section>
      )}

      {upcoming.length > 0 && (
        <Section title="Upcoming">
          {upcoming.map((item, i) => (
            <div key={item.id}>
              {i > 0 && <Separator />}
              <MaintenanceItemRow
                item={item}
                isOverdue={false}
                onClick={() => setSelectedItem(item)}
              />
            </div>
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
      <div className="mb-2 flex items-center gap-2">
        <h2
          className={`text-xs font-semibold uppercase tracking-wider ${
            variant === "overdue" ? "text-orange-500" : "text-muted-foreground"
          }`}
        >
          {title}
        </h2>
        {count !== undefined && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-xs font-medium ${
              variant === "overdue"
                ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {count}
          </span>
        )}
      </div>
      <div className="bg-card border-border rounded-lg border px-4">{children}</div>
    </section>
  );
}
