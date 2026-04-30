"use client";

import type { Home } from "@honeydew/core";
import { DEFAULT_HOME_ICON_KEY, type HomeIconKey } from "@honeydew/core";
import { Building, Building2, Home as HomeIcon, Hotel, TreePine, Warehouse } from "lucide-react";

const ICON_MAP: Record<HomeIconKey, typeof HomeIcon> = {
  house: HomeIcon,
  townhouse: Hotel,
  apartment: Building2,
  condo: Building,
  warehouse: Warehouse,
  lot: TreePine,
};

export const HOME_ICON_OPTIONS: { key: HomeIconKey; label: string }[] = [
  { key: "house", label: "House" },
  { key: "townhouse", label: "Townhouse" },
  { key: "apartment", label: "Apartment" },
  { key: "condo", label: "Condo" },
  { key: "warehouse", label: "Other building" },
  { key: "lot", label: "Lot" },
];

type Props = {
  home: Pick<Home, "id" | "imageUrl" | "iconKey" | "name">;
  size?: number;
  className?: string;
};

export function HomeAvatar({ home, size = 32, className }: Props) {
  const dimension = `${size}px`;
  const baseClass = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground ${className ?? ""}`;

  if (home.imageUrl) {
    return (
      // biome-ignore lint/performance/noImgElement: home image lives on the api worker origin; next/image would require remotePatterns config
      <img
        src={home.imageUrl}
        alt={home.name}
        className={baseClass}
        style={{ width: dimension, height: dimension, objectFit: "cover" }}
      />
    );
  }

  const key = (home.iconKey ?? DEFAULT_HOME_ICON_KEY) as HomeIconKey;
  const Icon = ICON_MAP[key] ?? ICON_MAP[DEFAULT_HOME_ICON_KEY];
  // Lucide icons accept a numeric size, but we set width/height via parent
  // for layout consistency. Slightly smaller stroke at small sizes.
  const iconPx = Math.max(12, Math.round(size * 0.55));
  return (
    <div className={baseClass} style={{ width: dimension, height: dimension }}>
      <Icon size={iconPx} strokeWidth={1.75} />
    </div>
  );
}
