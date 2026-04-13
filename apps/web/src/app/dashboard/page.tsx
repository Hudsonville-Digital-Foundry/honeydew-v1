"use client";

import { useSyncStatus } from "@/lib/use-sync-status";

export default function DashboardPage() {
  const syncStatus = useSyncStatus();

  return (
    <main className="mx-auto max-w-4xl p-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-2 text-sm">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              syncStatus === "idle"
                ? "bg-green-500"
                : syncStatus === "syncing"
                  ? "bg-yellow-500"
                  : syncStatus === "offline"
                    ? "bg-gray-400"
                    : "bg-red-500"
            }`}
          />
          <span className="text-muted-foreground capitalize">{syncStatus}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <DashboardCard title="Tasks" description="Manage your home tasks" href="/tasks" />
        <DashboardCard
          title="Maintenance"
          description="Track recurring maintenance"
          href="/maintenance"
        />
        <DashboardCard title="Plants" description="Care for your plants" href="/plants" />
      </div>
    </main>
  );
}

function DashboardCard({
  title,
  description,
  href,
}: {
  title: string;
  description: string;
  href: string;
}) {
  return (
    <a
      href={href}
      className="bg-card text-card-foreground border-border hover:bg-accent rounded-lg border p-6 transition-colors"
    >
      <h2 className="mb-1 font-semibold">{title}</h2>
      <p className="text-muted-foreground text-sm">{description}</p>
    </a>
  );
}
