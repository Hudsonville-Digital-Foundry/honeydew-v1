"use client";

import type { CarePlanPreset } from "@honeydew/core";
import { Badge, Card, CardContent, CardHeader } from "@honeydew/ui";
import Link from "next/link";

type ZoneMatch = "match" | "mismatch" | "unknown" | "no-limit";

function computeZoneMatch(preset: CarePlanPreset, homeZone: number | null): ZoneMatch {
  const min = preset.applicableZonesMin;
  const max = preset.applicableZonesMax;
  if (min === undefined && max === undefined) return "no-limit";
  if (homeZone === null) return "unknown";
  if (min !== undefined && homeZone < min) return "mismatch";
  if (max !== undefined && homeZone > max) return "mismatch";
  return "match";
}

interface PresetCardProps {
  preset: CarePlanPreset;
  homeZone: number | null;
}

export function PresetCard({ preset, homeZone }: PresetCardProps) {
  const match = computeZoneMatch(preset, homeZone);
  const stepCount = preset.steps.length;
  const min = preset.applicableZonesMin;
  const max = preset.applicableZonesMax;
  const hasZoneRange = min !== undefined || max !== undefined;
  const zoneRangeLabel = hasZoneRange
    ? `Zones ${min ?? "?"}–${max ?? "?"}`
    : null;

  return (
    <Link href={`/care-plans/browse/${preset.slug}`} className="block">
      <Card className="h-full transition-colors hover:bg-accent/40">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-medium tracking-[-0.01em] text-foreground">
              {preset.name}
            </h3>
            <Badge variant="outline" className="shrink-0 capitalize">
              {preset.category.replace(/_/g, " ")}
            </Badge>
          </div>
          <p className="text-sm font-light text-muted-foreground">{preset.description}</p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-light text-muted-foreground">
            <span>
              {stepCount} step{stepCount === 1 ? "" : "s"}
            </span>
            {zoneRangeLabel && (
              <>
                <span>·</span>
                <span>{zoneRangeLabel}</span>
              </>
            )}
            {match === "match" && (
              <Badge variant="default" className="ml-auto">
                Matches your zone
              </Badge>
            )}
            {match === "mismatch" && (
              <Badge variant="destructive" className="ml-auto">
                Outside your zone
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
