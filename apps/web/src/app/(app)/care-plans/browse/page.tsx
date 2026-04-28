"use client";

import { CARE_PLAN_PRESETS } from "@honeydew/core";
import { PageHeader } from "@honeydew/ui";
import { useState } from "react";
import { useHomeContext } from "@/lib/providers/home-provider";
import { PresetCard } from "../_components/preset-card";

const CATEGORIES = ["lawn", "pool", "hvac", "garden_bed", "exterior", "other"] as const;

function FilterPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
        active ? "bg-foreground text-background" : "bg-muted text-muted-foreground"
      }`}
    >
      {label.replace(/_/g, " ")}
    </button>
  );
}

export default function BrowsePresetsPage() {
  const { climateZone } = useHomeContext();
  const parsedZone = climateZone
    ? Number.parseInt(climateZone.match(/^(\d+)/)?.[1] ?? "", 10)
    : Number.NaN;
  const homeZone = Number.isNaN(parsedZone) ? null : parsedZone;

  const [filter, setFilter] = useState<string | null>(null);
  const filtered =
    filter === null ? CARE_PLAN_PRESETS : CARE_PLAN_PRESETS.filter((p) => p.category === filter);

  return (
    <div>
      <PageHeader
        title="Preset Care Plans"
        description="Curated multi-step programs you can install with one click."
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <FilterPill label="All" active={filter === null} onClick={() => setFilter(null)} />
        {CATEGORIES.map((c) => (
          <FilterPill
            key={c}
            label={c}
            active={filter === c}
            onClick={() => setFilter(c)}
          />
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((preset) => (
          <PresetCard key={preset.slug} preset={preset} homeZone={homeZone} />
        ))}
      </div>
    </div>
  );
}
