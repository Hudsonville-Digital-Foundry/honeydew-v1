"use client";

import { useState } from "react";
import { Eyebrow } from "@/components/eyebrow";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";

type Home = {
  name: string;
  loc: string;
  owned: string;
  sqft: string;
  tasks: number;
  img: string;
};

const HOMES: Home[] = [
  {
    name: "The Willow House",
    loc: "Burlington, VT · 1924",
    owned: "4y",
    sqft: "2,180",
    tasks: 12,
    img: "craftsman porch, autumn",
  },
  {
    name: "Cedar + Third",
    loc: "Portland, OR · 1968",
    owned: "11m",
    sqft: "1,640",
    tasks: 4,
    img: "mid-century flat front",
  },
  {
    name: "Rental · Unit 3B",
    loc: "Boston, MA · 1890",
    owned: "2y",
    sqft: "820",
    tasks: 1,
    img: "walk-up brownstone",
  },
];

const FEATURES = [
  {
    i: "group",
    t: "Share with a partner or tenant",
    d: "Co-owners edit everything. Tenants see only what's useful — manuals, bulb sizes, emergency contacts.",
  },
  {
    i: "swap_horiz",
    t: "Transfer at closing",
    d: "One link, one signature. The next owners get the manuals, the warranty dates, the contractor list — already sorted.",
  },
  {
    i: "file_download",
    t: "Export anything, anytime",
    d: "Receipts, contacts, histories. Your data is yours; leave whenever you want.",
  },
];

export function HomeAccountSection() {
  const [activeHome, setActiveHome] = useState(0);
  return (
    <section className="relative mx-auto max-w-6xl px-6 py-24">
      <div className="grid grid-cols-1 gap-14 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <Eyebrow>The home is the account</Eyebrow>
          <h2 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-foreground">
            Every home has a life before you. Give it one after.
          </h2>
          <p className="mt-4 max-w-[55ch] text-[15px] text-muted-foreground">
            Honeydew attaches everything to the house, not your account. Keep multiple homes. Share
            one with your partner. Hand the whole record — manuals, history, contractors — to the
            next owners when you sell.
          </p>

          <div className="mt-8 space-y-3">
            {FEATURES.map((x) => (
              <div
                key={x.t}
                className="flex gap-4 rounded-md border border-border/30 bg-card/60 p-4 shadow-xs"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
                  <MSym name={x.i} size={18} />
                </div>
                <div>
                  <div className="text-sm font-normal text-foreground">{x.t}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{x.d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Homes switcher */}
        <div className="relative">
          <KodamaCard variant="lifted" className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border/25 px-4 py-3">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
                <MSym name="home_work" size={14} /> Your homes
              </div>
              <button
                type="button"
                className="flex items-center gap-1 text-[11px] text-primary hover:underline"
              >
                <MSym name="add" size={14} /> Add home
              </button>
            </div>

            <div className="divide-y divide-border/20">
              {HOMES.map((h, i) => (
                <button
                  type="button"
                  key={h.name}
                  onClick={() => setActiveHome(i)}
                  className={`flex w-full items-center gap-4 px-4 py-3 text-left transition-colors ${
                    i === activeHome ? "bg-accent/60" : "hover:bg-accent/30"
                  }`}
                >
                  <div
                    className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md border border-border/30 bg-background font-mono text-[9px] tracking-widest text-muted-foreground"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(135deg, oklch(0.88 0.05 91 / 1) 0 8px, oklch(0.84 0.07 90 / 1) 8px 9px)",
                    }}
                  >
                    {h.img.split(" ")[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-serif text-base text-foreground">
                        {h.name}
                      </span>
                      {i === activeHome && <span aria-hidden className="home-pulse" />}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{h.loc}</div>
                  </div>
                  <div className="hidden shrink-0 text-right md:block">
                    <div className="font-mono text-[11px] text-muted-foreground">{h.sqft} sf</div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {h.tasks} open
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="border-t border-border/20 bg-background/50 px-4 py-3">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  Switching homes preserves everything — chores, receipts, contacts, history.
                </span>
                <MSym name="sync" size={14} />
              </div>
            </div>
          </KodamaCard>

          {/* Pill: transfer motion */}
          <div className="absolute -bottom-5 left-8 hidden items-center gap-2 rounded-full border border-border/40 bg-card px-4 py-2 shadow-lg md:inline-flex">
            <MSym name="swap_horiz" size={16} className="text-primary" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              Premium
            </span>
            <span className="text-xs text-foreground">Transfer home to new owner</span>
          </div>
        </div>
      </div>
    </section>
  );
}
