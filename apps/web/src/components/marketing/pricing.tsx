import Link from "next/link";
import { pricing } from "@/data/marketing";
import { HomePulse } from "./home-pulse";
import { MaterialIcon } from "./material-icon";

interface PricingProps {
  readonly className?: string;
}

export function Pricing({ className }: PricingProps) {
  return (
    <section
      id="pricing"
      className={`bg-white/20 py-32 ${className ?? ""}`}
    >
      <div className="mx-auto max-w-5xl px-6">
        <div className="mb-20 text-center">
          <h2 className="mb-4 text-4xl font-light text-aether-text tight-tracking">
            {pricing.headline}
          </h2>
          <p className="font-light text-aether-text-muted">{pricing.subhead}</p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          {pricing.tiers.map((tier) => (
            <div
              key={tier.name}
              className={`relative flex flex-col rounded-2xl glass-surface p-12 quiet-shadow border ${
                tier.recommended ? "border-aether-mint/40" : "border-aether-outline/20"
              }`}
            >
              <div className="mb-8">
                {tier.recommended && (
                  <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-aether-mint-soft px-3 py-1 text-[11px] font-medium tracking-wide text-aether-forest-deep">
                    <HomePulse />
                    Recommended
                  </span>
                )}
                <h3 className="mb-2 text-2xl font-light text-aether-text">{tier.name}</h3>
                <p className="text-sm font-light text-aether-text-muted">
                  {tier.tagline}
                </p>
              </div>

              <div className="mb-8 text-4xl font-light text-aether-text">
                {tier.price}
                {"priceSuffix" in tier && tier.priceSuffix && (
                  <span className="text-lg">{tier.priceSuffix}</span>
                )}
              </div>

              <ul className="mb-12 flex-grow space-y-4">
                {tier.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-center gap-3 text-sm font-light text-aether-text"
                  >
                    <MaterialIcon
                      name="check"
                      className="text-base text-aether-mint"
                    />
                    {feature}
                  </li>
                ))}
              </ul>

              <Link
                href={tier.cta.href}
                className={
                  tier.cta.variant === "filled"
                    ? "block w-full rounded-full bg-aether-forest py-4 text-center font-medium text-white transition-transform hover:scale-[1.02]"
                    : "block w-full rounded-full border border-aether-forest py-4 text-center font-medium text-aether-forest transition-colors hover:bg-aether-forest hover:text-white"
                }
              >
                {tier.cta.label}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
