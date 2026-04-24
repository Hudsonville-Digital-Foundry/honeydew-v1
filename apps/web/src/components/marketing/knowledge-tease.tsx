import { Eyebrow } from "@/components/eyebrow";
import { KodamaCard } from "@/components/kodama-card";
import { DesignTag } from "@/components/tag";

const TAGS = [
  "Appliances",
  "HVAC",
  "Plumbing",
  "Electrical",
  "Seasonal",
  "Exterior",
  "Lawn",
  "Interior",
];

export function KnowledgeTease() {
  return (
    <section id="kb" className="mx-auto max-w-6xl px-6 py-20">
      <KodamaCard variant="lifted" className="overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr]">
          <div className="p-8">
            <Eyebrow>Knowledge base</Eyebrow>
            <h3 className="mt-3 font-serif text-3xl tracking-tight text-foreground">
              A thousand tiny things a homeowner has to know, already written down.
            </h3>
            <p className="mt-3 text-sm text-muted-foreground">
              Nine curated guides ship with every home — HVAC, plumbing, appliances, seasonal,
              exterior, lawn, electrical, interior, and the index — so the first week isn&apos;t you
              googling &quot;how often should you flush a water heater.&quot;
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {TAGS.map((t) => (
                <DesignTag key={t}>{t}</DesignTag>
              ))}
            </div>
          </div>
          <div
            className="relative border-t border-border/30 bg-background p-6 md:border-l md:border-t-0"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, transparent 0 28px, oklch(0.69 0.04 59 / 0.12) 28px 29px)",
            }}
          >
            <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              / kb / plumbing / water-heater.md
            </div>
            <div className="mt-3 space-y-2 text-sm leading-relaxed">
              <p className="text-foreground"># Flushing your water heater</p>
              <p className="text-muted-foreground">
                Sediment builds at the bottom of a tank over years. Once a year:
              </p>
              <p className="text-muted-foreground">1. Turn off power (or gas, to pilot).</p>
              <p className="text-muted-foreground">2. Connect a hose to the drain valve.</p>
              <p className="text-muted-foreground">3. Run until the water runs clear…</p>
              <p className="mt-3 inline-block rounded-md border border-border/30 bg-card px-2 py-1 font-mono text-[10px] text-muted-foreground">
                ← Schedule this on your Rheem&apos;s yearly drum
              </p>
            </div>
          </div>
        </div>
      </KodamaCard>
    </section>
  );
}
