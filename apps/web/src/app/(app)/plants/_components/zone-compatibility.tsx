"use client";

import type { ZoneCompatibility } from "@honeydew/core";
import {
  getPlantSpeciesByScientificName,
  getZoneCompatibility,
  parseUsdaZoneNumber,
} from "@honeydew/core";
import { Separator } from "@honeydew/ui";

type CompatPresentation = {
  icon: string;
  /** Short label for the row + aria-label / title text on the icon-only badge. */
  label: string;
  /** Slightly more verbose copy for the detail sheet row. */
  detailTitle: string;
  /** Tailwind tone class. */
  tone: string;
};

const COMPAT_PRESENTATION: Record<ZoneCompatibility, CompatPresentation> = {
  hardy: {
    icon: "✅",
    label: "Hardy in your zone",
    detailTitle: "Hardy in your zone",
    tone: "text-primary",
  },
  marginal: {
    icon: "⚠️",
    label: "Marginally hardy",
    detailTitle: "Marginally hardy (±1 zone)",
    tone: "text-amber-700",
  },
  tender: {
    icon: "❌",
    label: "Not hardy in your zone",
    detailTitle: "Not hardy in your zone",
    tone: "text-destructive",
  },
};

/** Resolve the compatibility verdict from a plant's species + the home's zone. */
function resolveCompat(species: string | null, climateZone: string | null) {
  const homeZone = parseUsdaZoneNumber(climateZone);
  const speciesData = getPlantSpeciesByScientificName(species);
  const compat = getZoneCompatibility(homeZone, speciesData?.hardyZones);
  return compat ? { compat, hardyZones: speciesData?.hardyZones ?? null } : null;
}

/** Inline icon-only badge for compact lists like the plants page. */
export function ZoneCompatibilityBadge({
  species,
  climateZone,
}: {
  species: string | null;
  climateZone: string | null;
}) {
  const result = resolveCompat(species, climateZone);
  if (!result) return null;
  const presentation = COMPAT_PRESENTATION[result.compat];
  return (
    <span
      role="img"
      aria-label={presentation.label}
      title={presentation.label}
      className={`text-xs font-light ${presentation.tone}`}
    >
      {presentation.icon}
    </span>
  );
}

/** Verbose row with title + range subtitle for the plant detail sheet. */
export function ZoneCompatibilityRow({
  species,
  climateZone,
}: {
  species: string | null;
  climateZone: string | null;
}) {
  const result = resolveCompat(species, climateZone);
  if (!result?.hardyZones) return null;
  const presentation = COMPAT_PRESENTATION[result.compat];
  const [min, max] = result.hardyZones;
  const range = min === max ? `Zone ${min}` : `Zones ${min}–${max}`;

  return (
    <>
      <Separator />
      <div className="flex items-start gap-2.5 text-sm">
        <span aria-hidden className="leading-5">
          {presentation.icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`font-medium ${presentation.tone}`}>{presentation.detailTitle}</p>
          <p className="text-muted-foreground text-xs">
            Hardy in {range} · Your home is Zone {climateZone}
          </p>
        </div>
      </div>
    </>
  );
}
