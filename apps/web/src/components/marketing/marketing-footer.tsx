import { Wordmark } from "@/components/wordmark";

const COLUMNS = [
  { h: "Product", l: ["Features", "Pricing", "Changelog", "Status"] },
  { h: "Company", l: ["About", "Journal", "Hiring", "Press"] },
  { h: "Legal", l: ["Privacy", "Terms", "Security", "Data export"] },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-border/30">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-6 py-12 md:grid-cols-5">
        <div className="col-span-2">
          <Wordmark size="md" />
          <p className="mt-3 max-w-xs text-xs text-muted-foreground">
            Your home&apos;s growing encyclopedia and work tracker. Built in Vermont by people with
            too many binders.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
            <span aria-hidden className="home-pulse" />
            All systems nominal
          </div>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.h}>
            <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              {c.h}
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {c.l.map((i) => (
                <li key={i}>
                  <span className="text-foreground/80 hover:text-primary cursor-default">{i}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border/30">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 text-[11px] text-muted-foreground">
          <span>© 2026 Honeydew, Inc.</span>
          <span className="font-mono">v0.8 · kodama-grove</span>
        </div>
      </div>
    </footer>
  );
}
