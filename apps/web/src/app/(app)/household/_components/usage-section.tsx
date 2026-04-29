"use client";

import { Card } from "@honeydew/ui";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/30 py-2 last:border-0">
      <div className="text-sm">{label}</div>
      <div className="text-sm tabular-nums text-muted-foreground">{value}</div>
    </div>
  );
}

export function UsageSection() {
  return (
    <Card className="p-4">
      <h2 className="mb-2 text-base font-medium">Usage</h2>
      <Row label="Homes" value="—" />
      <Row label="Members" value="—" />
      <Row label="Document storage" value="—" />
    </Card>
  );
}
