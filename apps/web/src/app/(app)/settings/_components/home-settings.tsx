"use client";

import {
  COOLING_TYPES,
  HEATING_TYPES,
  HOME_TYPES,
  ROOF_TYPES,
  USDA_ZONE_CODES,
} from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { useRouter } from "next/navigation";
import { EditableField } from "@/components/editable-field";
import { updateHome } from "../actions";

type Home = {
  id: string;
  name: string;
  address: string | null;
  homeType: string | null;
  yearBuilt: number | null;
  squareFootage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  lotSize: number | null;
  heatingType: string | null;
  coolingType: string | null;
  roofType: string | null;
  climateZone: string | null;
};

const ENUM_LABELS: Record<string, string> = {
  house: "House", condo: "Condo", apartment: "Apartment", townhouse: "Townhouse",
  mobile: "Mobile", other: "Other",
  forced_air: "Forced air", radiant: "Radiant", baseboard: "Baseboard",
  heat_pump: "Heat pump", boiler: "Boiler", wood: "Wood", none: "None",
  central_ac: "Central AC", window_unit: "Window unit", mini_split: "Mini split",
  evaporative: "Evaporative",
  asphalt_shingle: "Asphalt shingle", metal: "Metal", tile: "Tile",
  flat: "Flat", slate: "Slate", wood_shake: "Wood shake",
};

export function HomeSettings({ home }: { home: Home }) {
  const router = useRouter();

  function save(field: string, value: string | number | null) {
    updateHome(home.id, { [field]: value }).then(() => router.refresh());
  }

  function saveText(field: string) {
    return (value: string) => save(field, value || null);
  }

  function saveNumber(field: string) {
    return (value: string) => {
      const num = value ? Number.parseFloat(value) : null;
      save(field, num != null && !Number.isNaN(num) ? num : null);
    };
  }

  function saveEnum(field: string, value: string | null) {
    save(field, value);
  }

  return (
    <div className="space-y-10">
      {/* Identity */}
      <section>
        <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">
          Identity
        </h2>
        <div className="rounded-2xl bg-card px-5 whisper-lift">
          <Row label="Name">
            <EditableField
              value={home.name}
              onSave={saveText("name")}
              placeholder="What do you call this home?"
            />
          </Row>
          <Row label="Address" last>
            <EditableField
              value={home.address}
              onSave={saveText("address")}
              placeholder="Where it lives."
            />
          </Row>
        </div>
      </section>

      {/* About this home */}
      <section>
        <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">
          About this home
        </h2>
        <div className="rounded-2xl bg-card px-5 whisper-lift">
          {/* Home type pills */}
          <div className="py-4 first:pt-5">
            <span className="mb-3 block text-sm font-normal text-aether-text-muted">Type</span>
            <PillSelector
              options={HOME_TYPES}
              value={home.homeType}
              onSelect={(v) => saveEnum("homeType", v)}
            />
          </div>

          {/* Two-column numeric */}
          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            <Row label="Year built">
              <EditableField
                value={home.yearBuilt?.toString() ?? null}
                onSave={saveNumber("yearBuilt")}
                placeholder="e.g. 1987"
              />
            </Row>
            <Row label="Sqft">
              <EditableField
                value={home.squareFootage?.toString() ?? null}
                onSave={saveNumber("squareFootage")}
                placeholder="Livable square feet"
              />
            </Row>
          </div>

          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            <Row label="Bedrooms">
              <EditableField
                value={home.bedrooms?.toString() ?? null}
                onSave={saveNumber("bedrooms")}
                placeholder="0"
              />
            </Row>
            <Row label="Bathrooms">
              <EditableField
                value={home.bathrooms?.toString() ?? null}
                onSave={saveNumber("bathrooms")}
                placeholder="e.g. 2.5"
              />
            </Row>
          </div>

          <Row label="Lot size">
            <EditableField
              value={home.lotSize?.toString() ?? null}
              onSave={saveNumber("lotSize")}
              placeholder="Acres"
            />
          </Row>

          {/* System pills */}
          <div className="py-4">
            <span className="mb-3 block text-sm font-normal text-aether-text-muted">Heating</span>
            <PillSelector
              options={HEATING_TYPES}
              value={home.heatingType}
              onSelect={(v) => saveEnum("heatingType", v)}
            />
          </div>

          <div className="py-4">
            <span className="mb-3 block text-sm font-normal text-aether-text-muted">Cooling</span>
            <PillSelector
              options={COOLING_TYPES}
              value={home.coolingType}
              onSelect={(v) => saveEnum("coolingType", v)}
            />
          </div>

          <div className="py-4">
            <span className="mb-3 block text-sm font-normal text-aether-text-muted">Roof</span>
            <PillSelector
              options={ROOF_TYPES}
              value={home.roofType}
              onSelect={(v) => saveEnum("roofType", v)}
            />
          </div>

          <div className="flex flex-col gap-2 py-4 pb-5">
            <div className="flex items-center gap-4">
              <span className="w-24 shrink-0 text-sm font-normal text-aether-text-muted">Climate zone</span>
              <select
                value={home.climateZone ?? ""}
                onChange={(e) => save("climateZone", e.target.value || null)}
                className="flex-1 border-0 border-b border-aether-outline/40 bg-transparent px-0 py-1 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
              >
                <option value="">Not set</option>
                {USDA_ZONE_CODES.map((z) => (
                  <option key={z} value={z}>Zone {z}</option>
                ))}
              </select>
            </div>
            <a
              href="https://planthardiness.ars.usda.gov/"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-28 text-xs font-light text-aether-text-muted transition-colors hover:text-aether-forest"
            >
              Find your zone →
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

function Row({
  label,
  last,
  children,
}: {
  label: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-center gap-4 py-4", last && "pb-5")}>
      <span className="w-24 shrink-0 text-sm font-normal text-aether-text-muted">{label}</span>
      {children}
    </div>
  );
}

function PillSelector({
  options,
  value,
  onSelect,
}: {
  options: readonly string[];
  value: string | null;
  onSelect: (value: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onSelect(value === opt ? null : opt)}
          className={cn(
            "rounded-full px-3 py-1.5 text-xs transition-colors",
            value === opt
              ? "bg-aether-mint-soft text-aether-forest-deep"
              : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
          )}
        >
          {ENUM_LABELS[opt] ?? opt}
        </button>
      ))}
    </div>
  );
}
