import type { Metadata } from "next"
import Link from "next/link"
import { CheckSquare, Wrench, FileText, HardHat } from "lucide-react"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Honeydew — Get it Honey Done",
  description:
    "The all-in-one platform to manage your home — tasks, maintenance, documents, and contractors in one place.",
  openGraph: {
    title: "Honeydew — Get it Honey Done",
    description:
      "Stop losing track of what your home needs. Honeydew keeps your tasks, maintenance, documents, and contractors organized.",
    siteName: "Honeydew",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Honeydew — Get it Honey Done",
    description:
      "Stop losing track of what your home needs. Honeydew keeps your tasks, maintenance, documents, and contractors organized.",
  },
}

const features = [
  {
    icon: CheckSquare,
    title: "Task Management",
    description:
      "Keep your household running with a shared to-do list that everyone can see. Assign tasks, set priorities, and never lose track of what needs doing.",
  },
  {
    icon: Wrench,
    title: "Maintenance Scheduling",
    description:
      "Your home tells you when it needs attention — before small problems become expensive ones. Set schedules once, and Honeydew handles the reminders.",
  },
  {
    icon: FileText,
    title: "Document Storage",
    description:
      "Warranties, manuals, receipts — finally organized and easy to find. Upload once, access anytime, and link documents to what they belong to.",
  },
  {
    icon: HardHat,
    title: "Contractor Management",
    description:
      "No more digging through old texts for your plumber's number. Keep your trusted contacts organized and connected to the work they do.",
  },
]

const steps = [
  {
    number: "1",
    title: "Sign up for free",
    description: "Create your account in seconds. No credit card needed.",
  },
  {
    number: "2",
    title: "Add your home",
    description: "Set up your home with the details that matter to you.",
  },
  {
    number: "3",
    title: "Stay organized",
    description: "Add tasks, schedule maintenance, and invite your household.",
  },
]

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 py-20 text-center md:py-32">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl">
          Get it Honey Done.
          <span className="block text-primary">With Honeydew.</span>
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground md:text-lg">
          Stop losing track of what your home needs. Honeydew keeps your tasks,
          maintenance, documents, and contractors organized — so you can spend
          weekends relaxing, not scrambling.
        </p>
        <div className="flex gap-3">
          <Button size="lg" asChild>
            <Link href="/register">Get Started</Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link href="/features">Learn More</Link>
          </Button>
        </div>

        {/* TODO: replace with real product screenshot */}
        <div className="mt-8 w-full max-w-3xl rounded-xl border bg-muted/50 p-8 text-center text-sm text-muted-foreground">
          <div className="aspect-video flex items-center justify-center rounded-lg border border-dashed">
            Product screenshot placeholder
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t">
        <div className="mx-auto max-w-5xl px-4 py-16 md:py-24">
          <h2 className="text-center text-2xl font-bold md:text-3xl">
            Up and running in minutes
          </h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {steps.map((step) => (
              <div key={step.number} className="text-center">
                <div
                  aria-hidden="true"
                  className="mx-auto flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
                >
                  {step.number}
                </div>
                <h3 className="mt-4 text-sm font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features grid */}
      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 py-16 md:py-24">
          <h2 className="text-center text-2xl font-bold md:text-3xl">
            Everything your home needs
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-sm text-muted-foreground">
            Stop juggling spreadsheets, apps, and sticky notes. Honeydew brings
            it all together.
          </p>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="flex gap-4 rounded-lg border bg-card p-5"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <feature.icon className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{feature.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Honeydew */}
      <section className="border-t">
        <div className="mx-auto max-w-5xl px-4 py-16 text-center md:py-24">
          <h2 className="text-2xl font-bold md:text-3xl">
            Why homeowners choose Honeydew
          </h2>
          <div className="mx-auto mt-8 grid max-w-3xl gap-6 md:grid-cols-3">
            <div className="rounded-lg border bg-card p-5">
              <h3 className="text-sm font-semibold">Simple</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                No learning curve. If you can make a to-do list, you can use
                Honeydew.
              </p>
            </div>
            <div className="rounded-lg border bg-card p-5">
              <h3 className="text-sm font-semibold">All-in-one</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Tasks, maintenance, documents, and contractors — finally in one
                place.
              </p>
            </div>
            <div className="rounded-lg border bg-card p-5">
              <h3 className="text-sm font-semibold">Built for homes</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Not a repurposed project tool. Designed from the ground up for
                homeowners.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t bg-primary/5">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 py-16 text-center md:py-24">
          <h2 className="text-2xl font-bold md:text-3xl">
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
