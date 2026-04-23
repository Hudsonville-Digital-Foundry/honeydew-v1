import Link from "next/link";
import { Button, cn } from "@honeydew/ui";
import { hero } from "@/data/marketing";

interface HeroProps {
  readonly className?: string;
}

export function Hero({ className }: HeroProps) {
  return (
    <section
      className={cn(
        "relative overflow-hidden px-6 py-24 md:py-32",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_60%_40%,oklch(0.8361_0.0713_90.3269/0.4)_0%,transparent_70%)]"
      />

      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-16 md:grid-cols-2">
        {/* Left: copy */}
        <div className="flex flex-col items-start gap-8">
          <h1 className="font-serif text-5xl font-semibold leading-tight text-foreground md:text-6xl">
            {hero.headline}
          </h1>
          <p className="max-w-md font-sans text-lg leading-relaxed text-muted-foreground">
            {hero.subhead}
          </p>
          <Button asChild size="lg">
            <Link href={hero.primaryCta.href}>{hero.primaryCta.label}</Link>
          </Button>
        </div>

        {/* Right: editorial illustration */}
        <div aria-hidden className="relative hidden md:flex md:items-center md:justify-center">
          <div className="relative h-80 w-80">
            {/* Layered parchment shapes suggesting depth and record */}
            <div className="absolute inset-8 rotate-6 rounded-2xl bg-card shadow-md" />
            <div className="absolute inset-6 rotate-3 rounded-2xl bg-accent/60 shadow-md" />
            <div className="absolute inset-4 rounded-2xl bg-card shadow-lg">
              <div className="flex h-full flex-col justify-center gap-3 p-8">
                <div className="h-2 w-3/4 rounded-full bg-primary/30" />
                <div className="h-2 w-1/2 rounded-full bg-primary/20" />
                <div className="mt-2 h-2 w-2/3 rounded-full bg-muted-foreground/20" />
                <div className="h-2 w-1/3 rounded-full bg-muted-foreground/15" />
                <div className="h-2 w-3/5 rounded-full bg-muted-foreground/15" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
