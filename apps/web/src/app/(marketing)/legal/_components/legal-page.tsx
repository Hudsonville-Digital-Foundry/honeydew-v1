import Link from "next/link";
import { MarketingFooter } from "@/components/marketing/marketing-footer";

interface LegalPageProps {
  readonly title: string;
  readonly children: React.ReactNode;
}

export function LegalPage({ title, children }: LegalPageProps) {
  return (
    <>
      <header className="border-b border-border px-6 py-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link
            href="/"
            className="font-serif text-base font-semibold tracking-tight text-foreground"
          >
            honeydew
          </Link>
          <Link
            href="/"
            className="font-sans text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Back to home
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-6 py-24">
        <h1 className="mb-12 font-serif text-5xl font-semibold text-foreground">
          {title}
        </h1>
        <div className="space-y-6 font-sans text-base leading-relaxed text-muted-foreground [&_h2]:mt-12 [&_h2]:mb-4 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-foreground [&_p]:max-w-2xl [&_strong]:font-semibold [&_strong]:text-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary/80">
          {children}
        </div>
      </article>

      <MarketingFooter />
    </>
  );
}
