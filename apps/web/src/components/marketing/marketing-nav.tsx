import Link from "next/link";
import { Button, cn } from "@honeydew/ui";
import { marketingNav } from "@/data/marketing";

interface MarketingNavProps {
  readonly className?: string;
}

export function MarketingNav({ className }: MarketingNavProps) {
  return (
    <nav className={cn("sticky top-0 z-50 border-b border-border bg-card", className)}>
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link
          href="/"
          className="font-serif text-lg font-semibold tracking-tight text-foreground"
        >
          {marketingNav.brand}
        </Link>

        <div className="hidden items-center gap-8 text-sm md:flex">
          {marketingNav.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="font-sans text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <Link
            href={marketingNav.signInHref}
            className="text-sm font-sans text-muted-foreground transition-colors hover:text-foreground"
          >
            {marketingNav.signInLabel}
          </Link>
          <Button asChild size="sm">
            <Link href={marketingNav.ctaHref}>{marketingNav.ctaLabel}</Link>
          </Button>
        </div>
      </div>
    </nav>
  );
}
