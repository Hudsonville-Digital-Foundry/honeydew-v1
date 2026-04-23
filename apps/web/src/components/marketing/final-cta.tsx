import Link from "next/link";
import { Button, cn } from "@honeydew/ui";
import { finalCta } from "@/data/marketing";

interface FinalCtaProps {
  readonly className?: string;
}

export function FinalCta({ className }: FinalCtaProps) {
  return (
    <section
      className={cn(
        "bg-secondary px-6 py-32 text-center",
        className,
      )}
    >
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-6">
        <h2 className="font-serif text-5xl font-semibold text-foreground md:text-6xl">
          {finalCta.headline}
        </h2>
        <p className="font-sans text-lg text-muted-foreground">
          {finalCta.subhead}
        </p>
        <Button asChild size="lg">
          <Link href={finalCta.cta.href}>{finalCta.cta.label}</Link>
        </Button>
      </div>
    </section>
  );
}
