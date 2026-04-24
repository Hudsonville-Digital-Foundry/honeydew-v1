"use client";

import { Skeleton } from "@honeydew/ui";
import Link from "next/link";
import { useAllMaintenanceCompletions, useMaintenanceItems } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { CompletionRow } from "../_components/completion-row";

const SKELETON_KEYS = ["s1", "s2", "s3", "s4", "s5"];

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
    <div className="mx-auto max-w-4xl p-6 md:p-8">
      <Link
        href="/maintenance"
        className="text-sm font-light text-muted-foreground transition-colors hover:text-primary"
      >
        ← Maintenance
      </Link>

      <div className="mt-6 mb-8">
        <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">
          Maintenance history
        </h1>
        <p className="mt-1 text-sm font-light text-muted-foreground">
          {completions.length === 0
            ? "Nothing logged yet"
            : `${completions.length} ${completions.length === 1 ? "completion" : "completions"} logged`}
        </p>
      </div>

      {isLoading && (
        <div className="rounded-2xl bg-card px-5 py-3 shadow-sm space-y-3">
          {SKELETON_KEYS.map((k) => (
            <Skeleton key={k} className="h-10 w-full" />
          ))}
        </div>
      )}

      {!isLoading && completions.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-foreground tracking-[-0.02em]">
            No maintenance has been logged yet.
          </p>
          <p className="max-w-sm text-sm font-light text-muted-foreground">
            Complete a maintenance item to start the record.
          </p>
        </div>
      )}

      {[...groups.entries()].map(([month, monthCompletions]) => (
        <section key={month} className="mb-8">
          <h2 className="mb-3 text-sm font-normal text-foreground">{month}</h2>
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
