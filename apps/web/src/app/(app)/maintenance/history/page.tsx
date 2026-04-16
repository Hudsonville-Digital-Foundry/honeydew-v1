"use client";

import Link from "next/link";
import { useMaintenanceCompletions, useMaintenanceItems } from "@/lib/db";
import { CompletionRow } from "../_components/completion-row";

export default function MaintenanceHistoryPage() {
  const { data: completions } = useMaintenanceCompletions();
  const { data: items } = useMaintenanceItems();

  const sorted = [...completions].sort(
    (a, b) => b.completedAt.getTime() - a.completedAt.getTime(),
  );

  // Group by month
  const groups = new Map<string, typeof sorted>();
  for (const completion of sorted) {
    const key = completion.completedAt.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    const group = groups.get(key) ?? [];
    group.push(completion);
    groups.set(key, group);
  }

  const itemTitleMap = new Map(items.map((i) => [i.id, i.title]));

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <Link
        href="/maintenance"
        className="text-sm font-light text-aether-text-muted transition-colors hover:text-aether-forest"
      >
        ← Maintenance
      </Link>

      <div className="mt-6 mb-8">
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">
          Maintenance history
        </h1>
        <p className="mt-1 text-sm font-light text-aether-text-muted">
          {completions.length === 0
            ? "Nothing logged yet"
            : `${completions.length} ${completions.length === 1 ? "completion" : "completions"} logged`}
        </p>
      </div>

      {completions.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-aether-text tracking-[-0.02em]">
            No maintenance has been logged yet.
          </p>
          <p className="max-w-sm text-sm font-light text-aether-text-muted">
            Complete a maintenance item to start the record.
          </p>
        </div>
      )}

      {[...groups.entries()].map(([month, monthCompletions]) => (
        <section key={month} className="mb-8">
          <h2 className="mb-3 text-sm font-normal text-aether-text">{month}</h2>
          <div className="rounded-2xl bg-card px-5 whisper-lift group">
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
