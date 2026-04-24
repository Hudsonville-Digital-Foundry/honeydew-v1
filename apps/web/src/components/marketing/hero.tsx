import { Button } from "@honeydew/ui";
import Link from "next/link";
import { MSym } from "@/components/msym";
import { HeroProductStack } from "./hero-product-stack";

const TRUST = [
  { k: "Free", v: "for your first home" },
  { k: "Offline", v: "first & syncs" },
  { k: "Export", v: "everything, anytime" },
  { k: "Transfer", v: "when you sell" },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-14 pb-24">
      <div aria-hidden className="absolute inset-0 topo opacity-60" />
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[80%] grain opacity-70" />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-14 px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
        {/* Left: copy */}
        <div className="pt-6">
          <div className="mb-8 inline-flex items-center gap-2 rounded-md border border-border/40 bg-card/70 px-3 py-1.5 text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground shadow-xs">
            <span aria-hidden className="home-pulse" />
            Home, in the primary sense
          </div>

          <h1 className="font-serif text-5xl font-normal leading-[1.04] tracking-tight text-foreground sm:text-6xl lg:text-[68px]">
            The binder
            <br />
            your house
            <br />
            <span className="italic text-primary">deserves.</span>
          </h1>

          <p className="mt-8 max-w-[46ch] text-[17px] leading-relaxed text-muted-foreground">
            Honeydew is a growing encyclopedia and work tracker for your home — every task, receipt,
            manual, warranty, and maintenance log in one place. Built to outlast your time in the
            house, and transferable when you sell it.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Button asChild size="lg">
              <Link href="/register">
                Start your home, free
                <MSym name="arrow_forward" size={18} />
              </Link>
            </Button>
            <a
              href="#features"
              className="group inline-flex items-center gap-2 px-2 py-3 text-sm text-foreground hover:text-primary"
            >
              <MSym name="play_circle" size={20} />
              Watch the 90-second tour
            </a>
          </div>

          {/* Trust row */}
          <div className="mt-14 grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-2">
            {TRUST.map((s) => (
              <div key={s.k} className="border-l border-border/40 pl-3">
                <div className="font-serif text-lg text-foreground">{s.k}</div>
                <div className="text-xs text-muted-foreground">{s.v}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: stacked product previews */}
        <HeroProductStack />
      </div>
    </section>
  );
}
