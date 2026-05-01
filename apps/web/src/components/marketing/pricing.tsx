import { Button } from "@honeydew/ui";
import Link from "next/link";
import { Eyebrow } from "@/components/eyebrow";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";
import { pricing } from "@/data/marketing";
import { FounderCounter } from "./founder-counter";

const FOUNDER_CAP = 50;

export function Pricing() {
  const founderHeadline = pricing.founder.headlineTemplate.replace("{cap}", String(FOUNDER_CAP));

  return (
    <section id="pricing" className="mx-auto max-w-5xl px-6 py-24">
      <div className="mb-12 text-center">
        <Eyebrow>{pricing.eyebrow}</Eyebrow>
        <h2 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-foreground">
          {pricing.headline}
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">{pricing.subhead}</p>
      </div>

      {/* Founder badge — sits above the tiers per spec. */}
      <div className="mb-8">
        <KodamaCard className="relative overflow-hidden border-primary/30 bg-primary/5 p-5">
          <div
            aria-hidden
            className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/15 blur-2xl"
          />
          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <Eyebrow>{pricing.founder.eyebrow}</Eyebrow>
                <FounderCounter />
              </div>
              <div className="mt-2 font-serif text-xl text-foreground">{founderHeadline}</div>
              <p className="mt-1 text-sm text-muted-foreground">{pricing.founder.body}</p>
            </div>
          </div>
        </KodamaCard>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {pricing.tiers.map((tier) => (
          <TierCard key={tier.slug} tier={tier} />
        ))}
      </div>
    </section>
  );
}

type Tier = (typeof pricing.tiers)[number];

function TierCard({ tier }: { tier: Tier }) {
  const card = (
    <KodamaCard
      variant={tier.recommended ? "lifted" : "default"}
      className="relative overflow-hidden p-7"
    >
      {tier.recommended && (
        <div
          aria-hidden
          className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/12 blur-2xl"
        />
      )}
      <div className="relative">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div
                className={`font-mono text-[11px] uppercase tracking-widest ${
                  tier.recommended ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {tier.name}
              </div>
              {tier.recommended && (
                <DesignTag tone="primary" className="!border-primary/40 !bg-primary/20">
                  Best value
                </DesignTag>
              )}
            </div>
            <div className="mt-2 font-serif text-3xl text-foreground">{tier.tagline}</div>
          </div>
          <div className="text-right">
            <div className="flex items-baseline gap-1">
              <span className="font-serif text-4xl text-foreground">{tier.price}</span>
              <span className="text-sm text-muted-foreground">{tier.priceSuffix}</span>
            </div>
            <div className="text-[11px] text-muted-foreground">{tier.footnote}</div>
          </div>
        </div>
        <ul className="mt-6 space-y-3 text-sm">
          {tier.features.map((f) => (
            <li key={f} className="flex items-start gap-3">
              <MSym
                name="check_circle"
                size={16}
                fill={1}
                className={`mt-0.5 ${tier.recommended ? "text-primary" : "text-foreground/70"}`}
              />
              <span className="text-foreground/90">{f}</span>
            </li>
          ))}
        </ul>
        <div className="mt-7">
          <Button
            asChild
            variant={tier.recommended ? "default" : "outline"}
            size="lg"
            className="w-full"
          >
            <Link href={tier.cta.href}>{tier.cta.label}</Link>
          </Button>
        </div>
      </div>
    </KodamaCard>
  );

  return tier.recommended ? <div className="relative">{card}</div> : card;
}
