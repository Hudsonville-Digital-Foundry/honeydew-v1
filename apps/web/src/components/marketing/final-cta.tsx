import { Button } from "@honeydew/ui";
import Link from "next/link";
import { MSym } from "@/components/msym";

export function FinalCta() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-24 text-center">
      <span aria-hidden className="home-pulse mx-auto mb-5 block !h-3 !w-3" />
      <h2 className="font-serif text-4xl leading-tight tracking-tight text-foreground sm:text-5xl">
        Give your house a <span className="text-primary">memory.</span>
      </h2>
      <p className="mx-auto mt-5 max-w-xl text-[15px] text-muted-foreground">
        Ten minutes of set-up. A lifetime of not rummaging through a drawer for the warranty on an
        appliance you no longer own.
      </p>
      <div className="mt-8 flex items-center justify-center gap-4">
        <Button asChild size="lg">
          <Link href="/register">
            Start your home, free
            <MSym name="arrow_forward" size={18} />
          </Link>
        </Button>
        <a
          href="#pricing"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
        >
          See the Premium preview
          <MSym name="arrow_forward" size={14} />
        </a>
      </div>
    </section>
  );
}
