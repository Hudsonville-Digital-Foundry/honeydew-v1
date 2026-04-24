import { cn } from "@honeydew/ui";
import type * as React from "react";

type Tone = "muted" | "primary" | "warning" | "destructive" | "outline";

const tones: Record<Tone, string> = {
  muted: "bg-muted text-muted-foreground border-border/30",
  primary: "bg-primary/15 text-primary border-primary/20",
  warning: "bg-warning/20 text-warning-foreground border-warning/30",
  destructive: "bg-destructive/15 text-destructive border-destructive/25",
  outline: "bg-transparent text-muted-foreground border-border/50",
};

export function DesignTag({
  children,
  tone = "muted",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-mono tracking-tight",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
