import { Button } from "@honeydew/ui";
import Link from "next/link";
import { Eyebrow } from "@/components/eyebrow";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";

const FREE_FEATURES = [
  "Unlimited tasks & maintenance items",
  "Home inventory with warranties",
  "Document vault — up to 2 GB",
  "Contractor rolodex",
  "Seasonal schedule, tuned to your climate",
  "Export anything, anytime",
];

const PREMIUM_FEATURES = [
  { t: "Home transfer at closing", sub: "Hand the full record to the next owner" },
  {
    t: "Multiple homes + tenant mode",
    sub: "Landlords see everything. Tenants see what's useful.",
  },
  { t: "Mobile companion app", sub: "Snap a receipt from the driveway." },
  { t: "Priority reminders", sub: "Push and email nudges, scheduled around your week." },
  { t: "Unlimited document storage", sub: "Keep 20 years of permits if you want" },
];

export function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-5xl px-6 py-24">
      <div className="mb-12 text-center">
        <Eyebrow>Pricing</Eyebrow>
        <h2 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-foreground">
          Free for your first house. Premium for the rest of them.
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Free */}
        <KodamaCard className="p-7">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                Basic
              </div>
              <div className="mt-2 font-serif text-3xl text-foreground">Free, forever</div>
            </div>
            <div className="text-right">
              <div className="font-serif text-4xl text-foreground">$0</div>
              <div className="text-[11px] text-muted-foreground">one home · one owner</div>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Everything you need to retire the binder: tasks, maintenance schedule, inventory,
            warranties, and receipts, all linked together.
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-3">
                <MSym name="check_circle" size={16} fill={1} className="mt-0.5 text-primary" />
                <span className="text-foreground/90">{f}</span>
              </li>
            ))}
          </ul>
          <div className="mt-7">
            <Button asChild variant="outline" size="lg" className="w-full">
              <Link href="/register">Start your home, free</Link>
            </Button>
          </div>
        </KodamaCard>

        {/* Premium */}
        <div className="relative">
          <KodamaCard variant="lifted" className="relative overflow-hidden p-7">
            <div
              aria-hidden
              className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/12 blur-2xl"
            />
            <div className="relative">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="font-mono text-[11px] uppercase tracking-widest text-primary">
                      Premium
                    </div>
                    <DesignTag tone="primary" className="!border-primary/40 !bg-primary/20">
                      Coming soon
                    </DesignTag>
                  </div>
                  <div className="mt-2 font-serif text-3xl text-foreground">
                    For the serial homeowner
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-baseline gap-1">
                    <span className="font-serif text-4xl text-foreground">$6</span>
                    <span className="text-sm text-muted-foreground">/ mo</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">billed annually · est.</div>
                </div>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Adds collaboration and home transfer — the parts that matter when you sell, or buy
                the next one.
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                {PREMIUM_FEATURES.map((f) => (
                  <li key={f.t} className="flex items-start gap-3">
                    <MSym name="bolt" size={16} fill={1} className="mt-0.5 text-primary" />
                    <div>
                      <div className="text-foreground/90">{f.t}</div>
                      <div className="text-xs text-muted-foreground">{f.sub}</div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex gap-3">
                {/* TODO: wire to waitlist form */}
                <Button asChild size="lg" className="flex-1">
                  <Link href="/register">
                    Join the waitlist
                    <MSym name="mail" size={16} />
                  </Link>
                </Button>
              </div>
              <div className="mt-3 text-center text-[11px] text-muted-foreground">
                We&apos;ll only write when it&apos;s ready. Waitlist gets the first year at 40% off.
              </div>
            </div>
          </KodamaCard>
        </div>
      </div>
    </section>
  );
}
