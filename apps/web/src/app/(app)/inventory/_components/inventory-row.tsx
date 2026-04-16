import type { InventoryItem } from "@honeydew/core";
import Link from "next/link";
import { CategoryIcon } from "./category-icon";
import { ConditionBadge } from "./condition-badge";

interface InventoryRowProps {
  readonly item: InventoryItem;
}

export function InventoryRow({ item }: InventoryRowProps) {
  const subtitle = [item.manufacturer, item.modelNumber].filter(Boolean).join(" · ");

  return (
    <Link
      href={`/inventory/${item.id}`}
      className="flex items-center gap-3 py-4 first:pt-5 last:pb-5 transition-colors hover:bg-aether-linen/30"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-aether-stone text-aether-text-muted">
        <CategoryIcon category={item.category} className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-normal text-aether-text">{item.name}</p>
        {subtitle && (
          <p className="truncate text-xs font-light text-aether-text-muted">{subtitle}</p>
        )}
      </div>
      <ConditionBadge condition={item.condition} />
    </Link>
  );
}
