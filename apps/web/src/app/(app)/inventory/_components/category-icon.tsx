import type { InventoryCategory } from "@honeydew/core";
import {
  Columns3,
  Droplets,
  Home,
  Lamp,
  Package,
  Refrigerator,
  ShieldCheck,
  Trees,
  Wind,
  Zap,
} from "lucide-react";

const CATEGORY_ICONS: Record<string, typeof Package> = {
  hvac: Wind,
  plumbing: Droplets,
  electrical: Zap,
  roofing: Home,
  appliance: Refrigerator,
  fixture: Lamp,
  structural: Columns3,
  exterior: Trees,
  safety: ShieldCheck,
  other: Package,
};

interface CategoryIconProps {
  readonly category: InventoryCategory | null;
  readonly className?: string;
}

export function CategoryIcon({ category, className = "h-4 w-4" }: CategoryIconProps) {
  const Icon = CATEGORY_ICONS[category ?? "other"] ?? Package;
  return <Icon className={className} />;
}
