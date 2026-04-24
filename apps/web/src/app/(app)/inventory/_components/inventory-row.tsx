import type { InventoryItem } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useWarranties } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { CategoryIcon } from "./category-icon";
import { ConditionBadge } from "./condition-badge";

interface InventoryRowProps {
  readonly item: InventoryItem;
}

export function InventoryRow({ item }: InventoryRowProps) {
  const { homeId } = useDb();
  const subtitle = [item.manufacturer, item.modelNumber].filter(Boolean).join(" · ");
  const { data: warranties = [] } = useWarranties(homeId);
  const itemWarranties = warranties.filter((w) => w.inventoryItemId === item.id);
  const now = new Date();
  const ninetyDays = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const hasExpiringWarranty = itemWarranties.some((w) => w.expiresAt <= ninetyDays);
  const hasUrgentWarranty = itemWarranties.some((w) => w.expiresAt <= thirtyDays);

  return (
    <Link
      href={`/inventory/${item.id}`}
      className="flex items-center gap-3 py-4 first:pt-5 last:pb-5 transition-colors hover:bg-background/30"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <CategoryIcon category={item.category} className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-normal text-foreground">{item.name}</p>
        {subtitle && (
          <p className="truncate text-xs font-light text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {hasExpiringWarranty && (
        <ShieldCheck
          className={cn(
            "h-3.5 w-3.5 shrink-0",
            hasUrgentWarranty ? "text-destructive" : "text-warning",
          )}
          aria-label="Warranty expiring soon"
        />
      )}
      <ConditionBadge condition={item.condition} />
    </Link>
  );
}
