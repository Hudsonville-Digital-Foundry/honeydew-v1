import type { ReactNode } from "react";
import { cn } from "../lib/utils";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  meta?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  meta,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn("mb-8", className)}>
      {eyebrow && <div className="mb-3">{eyebrow}</div>}
      <div className="flex min-h-[64px] items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-light tracking-[-0.02em] text-foreground">{title}</h1>
          {description && (
            <p className="mt-1 text-sm font-light text-muted-foreground">{description}</p>
          )}
          {meta && <div className="mt-1">{meta}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
