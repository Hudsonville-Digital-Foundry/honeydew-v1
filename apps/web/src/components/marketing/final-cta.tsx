import Link from "next/link";
import { finalCta } from "@/data/marketing";

interface FinalCtaProps {
  readonly className?: string;
}

export function FinalCta({ className }: FinalCtaProps) {
  return (
    <section className={`px-6 py-48 text-center ${className ?? ""}`}>
      <div className="mx-auto flex max-w-4xl flex-col items-center">
        <div className="mb-8 rounded-full border border-aether-mint/40 px-4 py-1 text-[10px] font-medium tracking-widest text-aether-forest uppercase">
          {finalCta.badge}
        </div>
        <h2 className="mb-12 text-5xl font-light text-aether-text tight-tracking md:text-6xl">
          {finalCta.headline}
        </h2>
        <Link
          href={finalCta.cta.href}
          className="rounded-full bg-aether-forest px-12 py-5 text-lg font-medium text-white transition-transform duration-300 hover:scale-105 active:scale-95"
        >
          {finalCta.cta.label}
        </Link>
      </div>
    </section>
  );
}
