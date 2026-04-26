import { cn } from "../lib/utils";
import { Skeleton } from "./skeleton";

interface RowListSkeletonProps {
  count?: number;
  rowHeight?: string;
  className?: string;
}

export function RowListSkeleton({
  count = 5,
  rowHeight = "h-12",
  className,
}: RowListSkeletonProps) {
  const keys = Array.from({ length: count }, (_, i) => `row-skel-${i}`);
  return (
    <div className={cn("rounded-2xl bg-card px-5 py-3 shadow-sm space-y-3", className)}>
      {keys.map((k) => (
        <Skeleton key={k} className={cn("w-full", rowHeight)} />
      ))}
    </div>
  );
}
