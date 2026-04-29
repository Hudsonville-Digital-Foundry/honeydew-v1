"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { organization } from "@/lib/auth-client";
import { useAllMaintenanceCompletions, useMaintenanceItems, useTasks } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";

type ActivityEntry = {
  id: string;
  title: string;
  detail: string;
  by: string | null;
  timestamp: Date;
  type: "task" | "maintenance";
};

type OrgMember = {
  userId: string;
  user?: { id: string; name?: string | null; email?: string | null } | null;
};

function firstName(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

function relTime(d: Date, now: Date): string {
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

export function ActivityStream({ homeId }: { homeId: string }) {
  const { organizationId, userId } = useHomeContext();
  const { data: tasks = [] } = useTasks(homeId);
  const { data: completions = [] } = useAllMaintenanceCompletions(homeId);
  const { data: maintenance = [] } = useMaintenanceItems(homeId);

  const { data: org } = useQuery({
    queryKey: ["org", "full", organizationId],
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const res = await organization.getFullOrganization({ query: { organizationId } });
      if (res.error) throw new Error(res.error.message ?? "Could not load household");
      return res.data;
    },
  });

  const memberNameById = new Map<string, string>();
  for (const m of (org?.members as OrgMember[] | undefined) ?? []) {
    const display = firstName(m.user?.name) ?? firstName(m.user?.email);
    if (display) memberNameById.set(m.userId, display);
  }

  const now = new Date();
  const itemMap = new Map(maintenance.map((m) => [m.id, m]));

  const taskEntries: ActivityEntry[] = tasks
    .filter((t) => t.completedAt !== null)
    .sort(
      (a, b) =>
        new Date(b.completedAt as Date).getTime() - new Date(a.completedAt as Date).getTime(),
    )
    .slice(0, 10)
    .map((t) => ({
      id: `t:${t.id}`,
      title: "Marked complete",
      detail: t.title,
      by: t.completedById
        ? t.completedById === userId
          ? "you"
          : (memberNameById.get(t.completedById) ?? null)
        : null,
      timestamp: new Date(t.completedAt as Date),
      type: "task" as const,
    }));

  const maintEntries: ActivityEntry[] = completions
    .slice()
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
    .slice(0, 10)
    .map((c) => {
      const item = itemMap.get(c.itemId);
      const by = c.completedById === userId ? "you" : (memberNameById.get(c.completedById) ?? null);
      return {
        id: `m:${c.id}`,
        title: "Maintenance completed",
        detail: item?.title ?? "Maintenance task",
        by,
        timestamp: new Date(c.completedAt),
        type: "maintenance" as const,
      };
    });

  const entries = [...taskEntries, ...maintEntries]
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 5);

  return (
    <KodamaCard className="p-0">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <MSym name="history" size={16} className="text-muted-foreground" />
          <span className="text-sm text-foreground">Recent activity</span>
        </div>
        <Link
          href="/maintenance/history"
          className="text-[11px] text-muted-foreground/80 hover:text-primary"
        >
          Full log →
        </Link>
      </div>
      <div className="space-y-4 px-5 pb-5">
        {entries.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            No activity yet — complete a task or maintenance item to start logging.
          </div>
        ) : (
          entries.map((a, i) => {
            const isTask = a.type === "task";
            return (
              <div key={a.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-md ${
                      isTask ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <MSym name={isTask ? "task_alt" : "build_circle"} size={14} />
                  </div>
                  {i < entries.length - 1 && <div className="mt-1 w-px flex-1 bg-border/30" />}
                </div>
                <div className="min-w-0 flex-1 pb-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-foreground">{a.title}</span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {relTime(a.timestamp, now)}
                    </span>
                  </div>
                  <div className="text-[12px] text-muted-foreground">{a.detail}</div>
                  {a.by && (
                    <div className="mt-0.5 font-mono text-[10px] text-muted-foreground/80">
                      by {a.by}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </KodamaCard>
  );
}
