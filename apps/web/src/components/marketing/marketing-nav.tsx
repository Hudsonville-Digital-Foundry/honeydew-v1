"use client";

import { Button } from "@honeydew/ui";
import Link from "next/link";
import { MSym } from "@/components/msym";
import { Wordmark } from "@/components/wordmark";

const NAV_ITEMS = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how" },
  { label: "Pricing", href: "#pricing" },
  { label: "Knowledge base", href: "#kb" },
];

export function MarketingNav() {
  return (
    <nav className="sticky top-0 z-30 border-b border-border/30 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="inline-flex items-center">
            <Wordmark size="md" />
          </Link>
          <span className="hidden items-center gap-2 rounded-md bg-accent/60 px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground md:inline-flex">
            <span aria-hidden className="home-pulse" />
            Early access
          </span>
        </div>
        <div className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((n) => (
            <a
              key={n.href}
              href={n.href}
              className="nav-link text-sm text-muted-foreground transition-colors hover:text-primary"
            >
              {n.label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden text-sm text-muted-foreground transition-colors hover:text-primary md:inline-flex"
          >
            Sign in
          </Link>
          <Button asChild variant="default" size="default">
            <Link href="/register">
              Start a home
              <MSym name="arrow_forward" size={16} />
            </Link>
          </Button>
        </div>
      </div>
    </nav>
  );
}
