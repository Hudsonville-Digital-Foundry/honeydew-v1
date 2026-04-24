import type * as React from "react";

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-muted-foreground">
      <span className="h-px w-6 bg-border/60" />
      <span>{children}</span>
      <span className="h-px w-6 bg-border/60" />
    </div>
  );
}
