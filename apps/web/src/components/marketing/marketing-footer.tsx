import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

const COLUMNS = [
  {
    h: "Product",
    l: [
      { label: "Features", href: "/#features" },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    h: "Legal",
    l: [
      { label: "Privacy", href: "/legal/privacy" },
      { label: "Terms", href: "/legal/terms" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-border/30">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-6 py-12 md:grid-cols-4">
        <div className="col-span-2">
          <Wordmark size="md" />
          <p className="mt-3 max-w-xs text-xs text-muted-foreground">
            A quiet operating system for intentional living. Built in Vermont by people with too
            many binders.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
            <span aria-hidden className="home-pulse" />
            All quiet
          </div>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.h}>
            <div className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              {c.h}
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {c.l.map((i) => (
                <li key={i.label}>
                  <Link href={i.href} className="text-foreground/80 hover:text-primary">
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border/30">
        <div className="mx-auto max-w-6xl px-6 py-4 text-[11px] text-muted-foreground">
          © 2026 Honeydew, Inc.
        </div>
      </div>
    </footer>
  );
}
