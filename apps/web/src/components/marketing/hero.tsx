import Image from "next/image";
import Link from "next/link";
import { hero } from "@/data/marketing";
import { HomePulse } from "./home-pulse";
import { MaterialIcon } from "./material-icon";

interface HeroProps {
  readonly className?: string;
}

export function Hero({ className }: HeroProps) {
  return (
    <section className={`relative overflow-hidden px-6 pt-44 pb-32 ${className ?? ""}`}>
      <div aria-hidden className="absolute inset-0 -z-10 mesh-gradient" />

      <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-aether-outline/40 bg-white/50 px-4 py-1 text-[11px] font-medium tracking-widest text-aether-text-muted uppercase">
          {hero.badge}
        </div>

        <h1 className="mb-8 text-6xl leading-[1.05] font-light text-aether-text tight-tracking md:text-8xl">
          {hero.headline}
        </h1>

        <p className="mb-12 max-w-2xl text-lg leading-relaxed font-light text-aether-text-muted md:text-xl">
          {hero.subhead}
        </p>

        <div className="flex flex-col items-center gap-6 md:flex-row">
          <Link
            href={hero.primaryCta.href}
            className="rounded-full bg-aether-forest px-8 py-4 text-base font-medium text-white transition-transform duration-300 hover:scale-105 active:scale-95"
          >
            {hero.primaryCta.label}
          </Link>
          <Link
            href={hero.secondaryCta.href}
            className="flex items-center gap-2 rounded-full px-8 py-4 text-base font-light text-aether-text transition-colors hover:bg-white/40"
          >
            {hero.secondaryCta.label}
            <MaterialIcon name="arrow_downward" className="text-sm" />
          </Link>
        </div>
      </div>

      <div className="relative mx-auto mt-24 max-w-6xl">
        <div className="relative z-10 flex items-end justify-center">
          <div className="group relative">
            <div className="absolute -top-12 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/40 glass-surface px-4 py-2 text-xs font-medium soft-float">
              <HomePulse />
              <span>{hero.syncBadge}</span>
            </div>
            <Image
              src={hero.deviceImage.src}
              alt={hero.deviceImage.alt}
              width={1600}
              height={1000}
              priority
              unoptimized
              className="rounded-2xl quiet-shadow opacity-95 transition-opacity duration-700 group-hover:opacity-100"
            />
          </div>
        </div>
        <div
          aria-hidden
          className="absolute top-1/2 left-1/2 -z-10 h-full w-full -translate-x-1/2 -translate-y-1/2 rounded-full bg-aether-mesh-mint/20 blur-[120px]"
        />
      </div>
    </section>
  );
}
