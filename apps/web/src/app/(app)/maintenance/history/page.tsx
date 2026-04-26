"use client";

import { Button, EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import Link from "next/link";
import { useAllMaintenanceCompletions, useMaintenanceItems } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { CompletionRow } from "../_components/completion-row";

export default function MaintenanceHistoryPage() {
  const { homeId } = useDb();
  const { data: completions = [], isLoading } = useAllMaintenanceCompletions(homeId);
  const { data: items = [] } = useMaintenanceItems(homeId);

  const sorted = [...completions].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );

  // Group by month
  const groups = new Map<string, typeof sorted>();
  for (const completion of sorted) {
    const key = new Date(completion.completedAt).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    const group = groups.get(key) ?? [];
    group.push(completion);
    groups.set(key, group);
  }

  const itemTitleMap = new Map(items.map((i) => [i.id, i.title]));

  return (
    <div>
      <PageHeader
        title="Maintenance history"
        description={
          completions.length === 0
            ? "Nothing logged yet"
            : `${completions.length} ${completions.length === 1 ? "completion" : "completions"} logged`
        }
        actions={
          <Button asChild variant="whisper" size="pill-sm">
            <Link href="/maintenance">← Maintenance</Link>
          </Button>
        }
      />

      {isLoading && <RowListSkeleton rowHeight="h-10" />}

      {!isLoading && completions.length === 0 && (
        <EmptyState
          title="No maintenance has been logged yet."
          description="Complete a maintenance item to start the record."
        />
      )}

      {[...groups.entries()].map(([month, monthCompletions]) => (
        <section key={month} className="mb-8">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
            {month}
          </h2>
          <div className="rounded-2xl bg-card px-5 shadow-sm group">
            {monthCompletions.map((completion) => (
              <CompletionRow
                key={completion.id}
                completion={completion}
                showItemTitle={itemTitleMap.get(completion.itemId) ?? "Unknown item"}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
