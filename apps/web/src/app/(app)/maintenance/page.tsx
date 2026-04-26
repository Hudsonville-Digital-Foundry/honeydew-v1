"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { Button, EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import Link from "next/link";
import { useState } from "react";
import { useMaintenanceItems } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddItemSheet } from "./_components/add-item-sheet";
import { MaintenanceDetailSheet } from "./_components/maintenance-detail-sheet";
import { MaintenanceItemRow } from "./_components/maintenance-item-row";

const SOON_DAYS = 30;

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
    <div>
      <PageHeader
        title="Maintenance"
        description={`${items.length} ${items.length === 1 ? "thing" : "things"} Honeydew is tracking${overdue.length > 0 ? ` · ${overdue.length} overdue` : ""}`}
        actions={
          <>
            <Button asChild variant="whisper" size="pill-sm">
              <Link href="/maintenance/history">View history</Link>
            </Button>
            <AddItemSheet />
          </>
        }
      />

      {isLoading && <RowListSkeleton className="mb-8" rowHeight="h-14" />}

      {!isLoading && items.length === 0 && (
        <EmptyState
          title="Nothing scheduled yet."
          description="The HVAC filter, the smoke alarm batteries, the gutter clean — Honeydew will remember them for you."
        />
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
              ? "text-xs font-medium uppercase tracking-[0.02em] text-destructive"
              : "text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground"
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
