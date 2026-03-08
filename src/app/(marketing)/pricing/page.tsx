import Link from "next/link"
import { Check, Minus } from "lucide-react"
import { Button } from "@/components/ui/button"

const tiers = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "For getting started with home management.",
    cta: "Get Started",
    features: [
      { label: "1 home", included: true },
      { label: "Up to 10 tasks", included: true },
      { label: "Basic maintenance reminders", included: true },
      { label: "100 MB document storage", included: true },
      { label: "Unlimited homes", included: false },
      { label: "Contractor management", included: false },
      { label: "Advanced scheduling", included: false },
      { label: "Priority support", included: false },
    ],
  },
  {
    name: "Pro",
    price: "$9",
    period: "/month",
    description: "For homeowners who want the full picture.",
    cta: "Start Free Trial",
    highlighted: true,
    features: [
      { label: "Unlimited homes", included: true },
      { label: "Unlimited tasks", included: true },
      { label: "Advanced maintenance scheduling", included: true },
      { label: "10 GB document storage", included: true },
      { label: "Contractor management", included: true },
      { label: "Household collaboration", included: true },
      { label: "Notification preferences", included: true },
      { label: "Priority support", included: true },
    ],
  },
]

export default function PricingPage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-4 py-16 text-center md:py-24">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
          Simple, honest pricing
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
          Start for free. Upgrade when you&apos;re ready for more.
        </p>
      </section>

      {/* Pricing cards */}
      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
          <div className="grid gap-6 md:grid-cols-2">
            {tiers.map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col rounded-xl border bg-card p-6 ${
                  tier.highlighted
                    ? "ring-2 ring-primary"
                    : ""
                }`}
              >
                {tier.highlighted && (
                  <span className="mb-3 inline-flex self-start rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    Most popular
                  </span>
                )}
                <h3 className="text-lg font-bold">{tier.name}</h3>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold">{tier.price}</span>
                  <span className="text-sm text-muted-foreground">
                    {tier.period}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {tier.description}
                </p>
                <Button
                  size="lg"
                  variant={tier.highlighted ? "default" : "outline"}
                  className="mt-6"
                  asChild
                >
                  <Link href="/register">{tier.cta}</Link>
                </Button>
                <ul className="mt-6 flex flex-col gap-2.5 border-t pt-6">
                  {tier.features.map((feature) => (
                    <li
                      key={feature.label}
                      className="flex items-center gap-2 text-xs"
                    >
                      {feature.included ? (
                        <Check className="size-3.5 text-primary" />
                      ) : (
                        <Minus className="size-3.5 text-muted-foreground/50" />
                      )}
                      <span
                        className={
                          feature.included
                            ? "text-foreground"
                            : "text-muted-foreground"
                        }
                      >
                        {feature.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
