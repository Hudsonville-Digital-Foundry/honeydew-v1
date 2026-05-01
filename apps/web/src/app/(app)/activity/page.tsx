"use client";

import { EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import Link from "next/link";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { type ActivityEvent, type ActivityKind, useActivity } from "@/lib/hooks";
import { memberLabel, useOrgMembers } from "@/lib/hooks/org-members";
import { useDb } from "@/lib/providers/home-provider";

const KIND_META: Record<ActivityKind, { icon: string; tone: "primary" | "muted" }> = {
  task_completed: { icon: "task_alt", tone: "primary" },
  maintenance_completed: { icon: "build_circle", tone: "primary" },
  project_created: { icon: "construction", tone: "muted" },
  warranty_created: { icon: "shield", tone: "muted" },
  inventory_created: { icon: "inventory_2", tone: "muted" },
  document_uploaded: { icon: "description", tone: "muted" },
  plant_created: { icon: "potted_plant", tone: "muted" },
  harvest_logged: { icon: "yard", tone: "primary" },
};

function relTime(iso: string, now: Date): string {
  const d = new Date(iso);
  const diff = now.getTime() - d.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-US", { weekday: "short" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function dayBucket(iso: string, now: Date): string {
  const d = new Date(iso);
  const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.floor((today.getTime() - startOfDay.getTime()) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-US", { weekday: "long" });
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export default function ActivityPage() {
  const { homeId, userId } = useDb();
  const { data: events = [], isLoading } = useActivity(homeId, 100);
  const { data: members = [] } = useOrgMembers();

  const memberNameById = new Map<string, string>();
  for (const m of members) memberNameById.set(m.userId, memberLabel(m));

  const now = new Date();

  // Group by day for visual scanning. Order is preserved from the API
  // (already sorted desc by timestamp).
  const buckets: { label: string; events: ActivityEvent[] }[] = [];
  for (const e of events) {
    const bucket = dayBucket(e.timestamp, now);
    const last = buckets[buckets.length - 1];
    if (last && last.label === bucket) {
      last.events.push(e);
    } else {
      buckets.push({ label: bucket, events: [e] });
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Activity"
        description="Everything that's happened across this home, in chronological order."
      />

      <div className="mt-6">
        {isLoading ? (
          <RowListSkeleton count={6} />
        ) : events.length === 0 ? (
          <EmptyState
            title="Nothing logged yet"
            description="Add a task, log a completion, or upload a document — it'll show up here."
          />
        ) : (
          <div className="space-y-8">
            {buckets.map((bucket) => (
              <section key={bucket.label}>
                <div className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  {bucket.label}
                </div>
                <KodamaCard className="p-0">
                  <ul className="divide-y divide-border/30">
                    {bucket.events.map((e) => {
                      const meta = KIND_META[e.kind];
                      const actorName =
                        e.actorId === userId
                          ? "you"
                          : e.actorId
                            ? (memberNameById.get(e.actorId) ?? null)
                            : null;
                      return (
                        <li key={e.id} className="flex gap-3 px-5 py-4">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                              meta.tone === "primary"
                                ? "bg-primary/15 text-primary"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            <MSym name={meta.icon} size={14} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="text-sm text-foreground">{e.title}</span>
                              <span className="shrink-0 text-[11px] text-muted-foreground">
                                {relTime(e.timestamp, now)}
                              </span>
                            </div>
                            {e.detail && (
                              <div className="text-[12px] text-muted-foreground">
                                {e.link ? (
                                  <Link
                                    href={e.link}
                                    className="hover:text-primary hover:underline underline-offset-2"
                                  >
                                    {e.detail}
                                  </Link>
                                ) : (
                                  e.detail
                                )}
                              </div>
                            )}
                            {actorName && (
                              <div className="mt-0.5 font-mono text-[10px] text-muted-foreground/80">
                                by {actorName}
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </KodamaCard>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
