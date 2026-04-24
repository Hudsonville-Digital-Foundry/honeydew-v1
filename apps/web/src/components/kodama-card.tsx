import { cn } from "@honeydew/ui";
import type * as React from "react";

type Variant = "default" | "lifted" | "flat";

const base = "bg-card border border-border/35 rounded-md";
const shadows: Record<Variant, string> = {
  default:
    "shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.15),3px_2px_4px_-1px_hsl(88_22%_35%_/_0.15)]",
  lifted: "shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.15),3px_4px_6px_-1px_hsl(88_22%_35%_/_0.15)]",
  flat: "shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)]",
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
