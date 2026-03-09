import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "About — Honeydew | Simplifying Home Management",
  description:
    "Learn why Honeydew was built to simplify the invisible work of keeping a home running. Simple, reliable, collaborative home management.",
  openGraph: {
    title: "About — Honeydew | Simplifying Home Management",
    description:
      "Learn why Honeydew was built to simplify the invisible work of keeping a home running. Simple, reliable, collaborative home management.",
    siteName: "Honeydew",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "About — Honeydew | Simplifying Home Management",
    description:
      "Learn why Honeydew was built to simplify the invisible work of keeping a home running. Simple, reliable, collaborative home management.",
  },
}

const values = [
  {
    title: "Simple",
    description:
      "Home management without the complexity. No learning curve, no clutter — just what you need.",
  },
  {
    title: "Reliable",
    description:
      "Set it and forget it. We'll remind you when maintenance is due and keep your data safe.",
  },
  {
    title: "Collaborative",
    description:
      "Your whole household, on the same page. Shared tasks, shared schedules, shared peace of mind.",
  },
]

export default function AboutPage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-4 py-16 text-center md:py-24">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
          We believe managing a home shouldn&apos;t feel like a second job.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground">
          Honeydew was built to simplify the invisible work of keeping a home
          running — so you can spend less time organizing and more time living.
        </p>
      </section>

      {/* Founder story */}
      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-3xl px-4 py-16 md:py-24">
          <div className="flex flex-col gap-4">
            <h2 className="text-xl font-bold">The story behind Honeydew</h2>
            <p className="text-sm text-muted-foreground">
              Every homeowner knows the feeling: a filter that should have been
              changed months ago, a warranty you can&apos;t find, a
              contractor&apos;s number buried in old texts. We&apos;ve all been
              there.
            </p>
            <p className="text-sm text-muted-foreground">
              Honeydew started as a simple idea — what if there was one place to
              track everything about your home? Not a complex enterprise tool,
              but something as natural as a shared to-do list that actually
              remembers the things you forget.
            </p>
            <p className="text-sm text-muted-foreground">
              Today, Honeydew helps homeowners stay on top of tasks,
              maintenance, documents, and contractors — all in one warm, friendly
              place. Your data is encrypted and stored securely, because peace of
              mind starts with knowing your information is safe.
            </p>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="border-t">
        <div className="mx-auto max-w-5xl px-4 py-16 md:py-24">
          <h2 className="text-center text-2xl font-bold">
            What we stand for
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {values.map((value) => (
              <div
                key={value.title}
                className="rounded-lg border bg-card p-5 text-center"
              >
                <h3 className="text-sm font-bold">{value.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {value.description}
                </p>
              </div>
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
