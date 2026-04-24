"use client";

import { Eyebrow } from "@/components/eyebrow";
import { ItemRow } from "@/components/item-row";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";

const MAINTENANCE = [
  { icon: "air", title: "Furnace filter", right: "Due 3d" },
  { icon: "water_drop", title: "Drain water heater", right: "Due 12d" },
  { icon: "eco", title: "Blow out sprinklers", right: "Due 18d" },
];

const INVENTORY = [
  { label: "Water heater", meta: "Rheem · 50gal" },
  { label: "Dishwasher", meta: "Bosch SHXM78" },
  { label: "Living paint", meta: "BM Revere Pewter" },
  { label: "Kitchen bulb", meta: "E26 · 800lm · 2700K" },
];

export function FeatureTriad() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-6 py-20">
      <div className="mb-12 flex items-end justify-between gap-8">
        <div className="max-w-xl">
          <Eyebrow>The core loop</Eyebrow>
          <h2 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-foreground">
            Three ways your house keeps track of itself.
          </h2>
        </div>
        <p className="hidden max-w-sm text-sm text-muted-foreground md:block">
          Everything in Honeydew sits on three shared surfaces: a task list you&apos;d actually use,
          a maintenance log that knows the seasons, and an inventory that remembers what&apos;s
          under the sink.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Tasks */}
        <KodamaCard className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <MSym name="checklist" size={18} className="text-primary" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              01 · Tasks
            </span>
          </div>
          <h3 className="font-serif text-2xl leading-tight text-foreground">
            A to-do list that knows your house.
          </h3>
          <p className="mt-3 text-sm text-muted-foreground">
            Tag by room, link to a contractor or a manual, attach a photo. Priorities, stages, and
            recurring chores — just like issue tracking, but for your home.
          </p>
          <div className="mt-5 divide-y divide-border/20 border-t border-border/20">
            <ItemRow
              checked={false}
              onToggle={() => {}}
              priority="high"
              title="Patch drywall — guest bath"
              right="Tue"
            />
            <ItemRow
              checked={true}
              onToggle={() => {}}
              priority="medium"
              title="Replace doorbell battery"
              right="Mon"
            />
            <ItemRow
              checked={false}
              onToggle={() => {}}
              priority="low"
              title="Order furnace filters"
              right="In 3d"
            />
          </div>
        </KodamaCard>

        {/* Maintenance */}
        <KodamaCard className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <MSym name="build_circle" size={18} className="text-primary" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              02 · Maintenance
            </span>
          </div>
          <h3 className="font-serif text-2xl leading-tight text-foreground">
            Recurring care, on a seasonal drumbeat.
          </h3>
          <p className="mt-3 text-sm text-muted-foreground">
            A curated starter schedule — filters, gutters, smoke detectors — adjusted to your
            climate zone. Complete an item, Honeydew schedules the next.
          </p>

          <div className="mt-5 border-t border-border/20 pt-3">
            <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
              <MSym name="calendar_month" size={14} /> <span>This season · autumn</span>
            </div>
            {MAINTENANCE.map((r) => (
              <div key={r.title} className="flex items-center gap-3 py-2 text-sm">
                <MSym name={r.icon} size={15} className="text-muted-foreground" />
                <span className="flex-1 truncate text-foreground">{r.title}</span>
                <span className="text-xs text-muted-foreground">{r.right}</span>
              </div>
            ))}
          </div>
        </KodamaCard>

        {/* Inventory */}
        <KodamaCard className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <MSym name="inventory_2" size={18} className="text-primary" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              03 · Inventory
            </span>
          </div>
          <h3 className="font-serif text-2xl leading-tight text-foreground">
            A living record of what&apos;s in your walls.
          </h3>
          <p className="mt-3 text-sm text-muted-foreground">
            Every appliance, filter size, paint color, and lightbulb SKU. Warranties and receipts
            attach themselves. Future-you will thank present-you.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2 border-t border-border/20 pt-4 text-xs">
            {INVENTORY.map((x) => (
              <div
                key={x.label}
                className="rounded-md border border-border/25 bg-background/60 p-2"
              >
                <div className="truncate text-[11px] text-muted-foreground">{x.label}</div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-foreground">
                  {x.meta}
                </div>
              </div>
            ))}
          </div>
        </KodamaCard>
      </div>
    </section>
  );
}
