import Link from "next/link";
import { HomePulse } from "@/components/marketing/home-pulse";
import { MarketingFooter } from "@/components/marketing/marketing-footer";

interface LegalPageProps {
  readonly title: string;
  readonly children: React.ReactNode;
}

export function LegalPage({ title, children }: LegalPageProps) {
  return (
    <>
      <header className="border-b border-aether-stone-high/60 px-6 py-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-base font-normal tracking-tight text-aether-text"
          >
            <HomePulse />
            <span>honeydew</span>
          </Link>
          <Link
            href="/"
            className="text-sm font-light text-aether-text-muted transition-colors hover:text-aether-forest"
          >
            ← Back to home
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-6 py-24">
        <h1 className="mb-12 text-5xl font-light text-aether-text tight-tracking">
          {title}
        </h1>
        <div className="prose-honeydew space-y-6 text-base font-light leading-relaxed text-aether-text-muted [&_h2]:mt-12 [&_h2]:mb-4 [&_h2]:text-2xl [&_h2]:font-light [&_h2]:text-aether-text [&_h2]:tight-tracking-md [&_p]:max-w-2xl [&_strong]:font-medium [&_strong]:text-aether-text [&_a]:text-aether-forest [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-aether-mint">
          {children}
        </div>
      </article>

      <MarketingFooter />
    </>
  );
}
