"use client";

import { Card } from "@honeydew/ui";
import Link from "next/link";
import { useSubscription } from "@/lib/hooks/billing";

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function Row({
  label,
  value,
  atLimit,
  showUpgrade,
}: {
  label: string;
  value: string;
  atLimit: boolean;
  showUpgrade: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border/30 py-2 last:border-0">
      <div className="text-sm">{label}</div>
      <div className="flex items-center gap-2">
        <span className="text-sm tabular-nums text-muted-foreground">{value}</span>
        {atLimit && showUpgrade && (
          <Link href="/upgrade" className="text-xs text-primary underline-offset-2 hover:underline">
            Upgrade
          </Link>
        )}
      </div>
    </div>
  );
}

export function UsageSection() {
  const { data: sub } = useSubscription();
  if (!sub) return <Card className="p-4">Loading usage…</Card>;

  const showUpgrade = sub.effectiveTier === "free";
  const { homes, members, storage } = sub.usage;

  const homesValue = homes.limit == null ? `${homes.used}` : `${homes.used} of ${homes.limit}`;
  const homesAtLimit = homes.limit != null && homes.used >= homes.limit;

  const membersValue =
    members.limit == null ? `${members.used}` : `${members.used} of ${members.limit}`;
  const membersAtLimit = members.limit != null && members.used >= members.limit;

  const storageValue = `${formatBytes(storage.usedBytes)} of ${formatBytes(storage.limitBytes)}`;
  const storageAtLimit = storage.usedBytes >= storage.limitBytes;

  return (
    <Card className="p-4">
      <h2 className="mb-2 text-base font-medium">Usage</h2>
      <Row label="Homes" value={homesValue} atLimit={homesAtLimit} showUpgrade={showUpgrade} />
      <Row label="Members" value={membersValue} atLimit={membersAtLimit} showUpgrade={showUpgrade} />
      <Row
        label="Document storage"
        value={storageValue}
        atLimit={storageAtLimit}
        showUpgrade={showUpgrade}
      />
    </Card>
  );
}
