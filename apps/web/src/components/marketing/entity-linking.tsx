import { Eyebrow } from "@/components/eyebrow";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";

type Link = {
  icon: string;
  title: string;
  meta: string;
  tone: "primary" | "muted";
};

const LINKS: Link[] = [
  {
    icon: "verified",
    title: "Manufacturer warranty",
    meta: "Expires May 2028 · 4y left",
    tone: "primary",
  },
  {
    icon: "picture_as_pdf",
    title: "Owner's manual",
    meta: "Rheem_XE50_install.pdf · 3.4 MB",
    tone: "muted",
  },
  {
    icon: "handyman",
    title: "Marshall's Plumbing",
    meta: "Installed + last service · Apr 14",
    tone: "muted",
  },
  {
    icon: "receipt_long",
    title: "Lowe's #4412 · $1,104",
    meta: "Paid by card · receipt attached",
    tone: "muted",
  },
];

export function EntityLinking() {
  return (
    <section id="how" className="relative mx-auto max-w-6xl px-6 py-24">
      <div aria-hidden className="absolute inset-0 -z-10 topo opacity-40" />
      <div className="mb-14 max-w-2xl">
        <Eyebrow>The connective tissue</Eyebrow>
        <h2 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-foreground">
          One water heater. A warranty, an installer, a receipt, and every time anyone&apos;s looked
          at it.
        </h2>
        <p className="mt-4 text-[15px] text-muted-foreground">
          Everything links to everything. A maintenance task references its appliance; an appliance
          references its warranty, manual, and the plumber who installed it. Search finds it from
          any angle.
        </p>
      </div>

      <div className="relative">
        {/* Relationship graph */}
        <svg
          viewBox="0 0 1200 360"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
          aria-hidden="true"
          role="presentation"
        >
          <path d="M 260 120 C 380 120, 440 80, 560 80" className="link-line" />
          <path d="M 260 150 C 420 150, 520 180, 640 200" className="link-line" />
          <path d="M 260 190 C 380 220, 480 280, 600 300" className="link-line" />
          <path d="M 720 110 C 820 110, 880 180, 960 180" className="link-line" />
          <path d="M 720 230 C 820 230, 880 260, 960 280" className="link-line" />
        </svg>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-[0.95fr_1.1fr_0.95fr]">
          {/* LEFT: the appliance */}
          <div className="relative md:mt-8">
            <KodamaCard variant="lifted" className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  <MSym name="hot_tub" size={14} /> Appliance
                </div>
                <DesignTag tone="primary">Linked · 7</DesignTag>
              </div>
              <div className="mt-2 font-serif text-xl text-foreground">Rheem Performance Plus</div>
              <div className="text-xs text-muted-foreground">Water heater · basement mech room</div>

              {/* Placeholder appliance card — striped */}
              <div
                className="mt-4 aspect-[4/2.2] w-full overflow-hidden rounded-md border border-border/30 bg-background"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(135deg, oklch(0.88 0.05 91 / 1) 0 10px, oklch(0.84 0.07 90 / 1) 10px 11px)",
                }}
              >
                <div className="flex h-full items-center justify-center font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  appliance photo
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <div className="text-muted-foreground">Model</div>
                  <div className="font-mono text-foreground">XE50M06ST45U1</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Installed</div>
                  <div className="text-foreground">May 2022</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Capacity</div>
                  <div className="text-foreground">50 gal</div>
                </div>
              </div>
            </KodamaCard>
          </div>

          {/* MIDDLE: graph column with "links to" chips */}
          <div className="flex flex-col gap-3 self-center">
            {LINKS.map((l) => (
              <KodamaCard key={l.title} variant="flat" className="flex items-center gap-3 p-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <MSym name={l.icon} size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-foreground">{l.title}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{l.meta}</div>
                </div>
                <MSym name="north_east" size={14} className="text-muted-foreground" />
              </KodamaCard>
            ))}
          </div>

          {/* RIGHT: tasks & maintenance that reference it */}
          <div className="flex flex-col gap-4 md:mt-16">
            <KodamaCard className="p-4">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                <MSym name="event_repeat" size={14} /> Schedule
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <MSym name="water_drop" size={14} className="text-primary" />
                  <span className="flex-1 truncate text-foreground">Flush tank — annual</span>
                  <span className="font-mono text-[11px] text-muted-foreground">Oct</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <MSym name="compare_arrows" size={14} className="text-muted-foreground" />
                  <span className="flex-1 truncate text-foreground">Check anode rod — 3yr</span>
                  <span className="font-mono text-[11px] text-muted-foreground">2027</span>
                </div>
              </div>
            </KodamaCard>

            <KodamaCard className="p-4">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                <MSym name="history" size={14} /> Visits
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  <span className="flex-1 text-foreground">Pilot relight — Marshall&apos;s</span>
                  <span className="text-[11px] text-muted-foreground">Feb &apos;26</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-border" />
                  <span className="flex-1 text-foreground">Annual flush</span>
                  <span className="text-[11px] text-muted-foreground">Oct &apos;25</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-border" />
                  <span className="flex-1 text-foreground">Installation</span>
                  <span className="text-[11px] text-muted-foreground">May &apos;22</span>
                </div>
              </div>
            </KodamaCard>
          </div>
        </div>
      </div>
    </section>
  );
}
