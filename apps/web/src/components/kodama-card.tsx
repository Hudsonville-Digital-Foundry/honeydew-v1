import { cn } from "@honeydew/ui";
import type * as React from "react";

type Variant = "default" | "lifted" | "flat";

const base = "bg-card border border-border/60 rounded-lg";
const shadows: Record<Variant, string> = {
  default: "shadow-sm",
  lifted: "shadow-md",
  flat: "shadow-none",
};

export function KodamaCard({
  children,
  className,
  variant = "default",
  as: Tag = "div",
  ...rest
}: {
  children?: React.ReactNode;
  className?: string;
  variant?: Variant;
  as?: React.ElementType;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={cn(base, shadows[variant], className)} {...rest}>
      {children}
    </Tag>
  );
}
