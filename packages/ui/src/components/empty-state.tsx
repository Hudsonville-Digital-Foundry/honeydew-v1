import type { ReactNode } from "react";
import { cn } from "../lib/utils";

interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-3 py-24 text-center", className)}>
      {icon && <div className="text-muted-foreground mb-1">{icon}</div>}
      <p className="text-2xl font-light tracking-[-0.02em] text-foreground">{title}</p>
      {description && (
        <p className="max-w-sm text-sm font-light text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
