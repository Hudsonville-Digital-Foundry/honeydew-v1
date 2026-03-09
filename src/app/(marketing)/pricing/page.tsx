import type { Metadata } from "next"
import Link from "next/link"
import { Check, Minus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Pricing — Honeydew | Free & Pro Plans for Home Management",
  description:
    "Start managing your home for free with Honeydew. Upgrade to Pro for unlimited homes, tasks, 10 GB storage, and priority support at $9/month.",
  openGraph: {
    title: "Pricing — Honeydew | Free & Pro Plans for Home Management",
    description:
      "Start managing your home for free with Honeydew. Upgrade to Pro for unlimited homes, tasks, 10 GB storage, and priority support at $9/month.",
    siteName: "Honeydew",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pricing — Honeydew | Free & Pro Plans for Home Management",
    description:
      "Start managing your home for free with Honeydew. Upgrade to Pro for unlimited homes, tasks, 10 GB storage, and priority support at $9/month.",
  },
}

const tiers = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Everything you need to get started.",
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
    cta: "Start 14-Day Free Trial",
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

const faqs = [
  {
    question: "How long is the free trial?",
    answer:
      "The Pro plan comes with a 14-day free trial. No credit card required to start — you only pay if you decide to continue after the trial.",
  },
  {
    question: "Can I cancel anytime?",
    answer:
      "Yes, you can cancel your Pro subscription at any time. You'll keep access until the end of your billing period.",
  },
  {
    question: "What happens when I hit the Free plan limits?",
    answer:
      "You can keep using Honeydew on the Free plan — you just won't be able to add more tasks or homes beyond the limits. Upgrade to Pro anytime to unlock everything.",
  },
  {
    question: "Is my data secure?",
    answer:
      "Your data is encrypted and stored securely. We never share your information with third parties.",
  },
  {
    question: "Can I switch plans later?",
    answer:
      "Absolutely. You can upgrade to Pro or downgrade to Free at any time from your account settings.",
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
                className={cn(
                  "flex flex-col rounded-xl border bg-card p-6",
                  tier.highlighted && "ring-2 ring-primary",
                )}
              >
                {tier.highlighted && (
                  <span className="mb-3 inline-flex self-start rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    Recommended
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
                        <>
                          <Check className="size-3.5 text-primary" aria-hidden="true" />
                          <span className="sr-only">Included:</span>
                        </>
                      ) : (
                        <>
                          <Minus className="size-3.5 text-muted-foreground/50" aria-hidden="true" />
                          <span className="sr-only">Not included:</span>
                        </>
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

      {/* FAQ */}
      <section className="border-t">
        <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
          <h2 className="text-center text-2xl font-bold">
            Frequently asked questions
          </h2>
          <div className="mt-10 flex flex-col gap-3">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-lg border bg-card"
              >
                <summary className="flex cursor-pointer select-none items-center justify-between gap-4 p-5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <span aria-hidden="true" className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180">
                    ▾
                  </span>
                </summary>
                <p className="border-t px-5 pb-5 pt-4 text-sm text-muted-foreground">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t bg-primary/5">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 py-16 text-center md:py-24">
          <h2 className="text-2xl font-bold">
            Ready to get it Honey Done?
          </h2>
          <p className="text-sm text-muted-foreground">
            Free to start. No credit card required.
          </p>
          <Button size="lg" asChild>
            <Link href="/register">Sign up for free</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
