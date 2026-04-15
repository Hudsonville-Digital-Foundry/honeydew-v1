import Link from "next/link";
import { marketingNav } from "@/data/marketing";
import { HomePulse } from "./home-pulse";

interface MarketingNavProps {
  readonly className?: string;
}

export function MarketingNav({ className }: MarketingNavProps) {
  return (
    <nav
      className={`fixed top-6 left-1/2 z-50 mx-auto flex w-[90%] max-w-4xl -translate-x-1/2 items-center justify-between rounded-full border border-white/40 glass-surface px-6 py-3 quiet-shadow transition-all duration-300 ${className ?? ""}`}
    >
      <Link
        href="/"
        className="flex items-center gap-2 text-base font-normal tracking-tight text-aether-text"
      >
        <HomePulse />
        <span>{marketingNav.brand}</span>
      </Link>

      <div className="hidden items-center gap-8 text-sm font-light tracking-tight md:flex">
        {marketingNav.links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className="text-aether-text-muted transition-colors duration-300 hover:text-aether-forest"
          >
            {link.label}
          </a>
        ))}
      </div>

      <div className="flex items-center gap-4">
        <Link
          href={marketingNav.signInHref}
          className="text-sm font-light text-aether-text-muted transition-colors hover:text-aether-forest"
        >
          {marketingNav.signInLabel}
        </Link>
        <Link
          href={marketingNav.ctaHref}
          className="rounded-full bg-aether-forest px-5 py-2 text-sm font-medium text-white transition-transform duration-300 hover:scale-105 active:scale-95"
        >
          {marketingNav.ctaLabel}
        </Link>
      </div>
    </nav>
  );
}
