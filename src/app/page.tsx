import Link from "next/link"
import { CheckSquare, Wrench, FileText, HardHat } from "lucide-react"
import { Button } from "@/components/ui/button"

const features = [
  {
    icon: CheckSquare,
    title: "Task Management",
    description: "Track every to-do. Assign tasks, set priorities, tag and filter to stay organized.",
  },
  {
    icon: Wrench,
    title: "Maintenance Scheduling",
    description: "Never miss a filter change. Automated reminders and recurring maintenance tracking.",
  },
  {
    icon: FileText,
    title: "Document Storage",
    description: "Warranties, manuals, receipts — organized, searchable, and linked to what matters.",
  },
  {
    icon: HardHat,
    title: "Contractor Management",
    description: "Your trusted crew. Contact info, specialties, and notes linked to tasks and jobs.",
  },
]

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 py-20 text-center md:py-32">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl">
          Get it Honey Done.
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground md:text-lg">
          The all-in-one platform to manage your home — tasks, maintenance,
          documents, and contractors in one place.
        </p>
        <div className="flex gap-3">
          <Button size="lg" asChild>
            <Link href="/register">Get Started</Link>
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link href="/features">Learn More</Link>
          </Button>
        </div>

        {/* Screenshot placeholder */}
        <div className="mt-8 w-full max-w-3xl rounded-xl border bg-muted/50 p-8 text-center text-sm text-muted-foreground">
          <div className="aspect-video flex items-center justify-center rounded-lg border border-dashed">
            Product screenshot placeholder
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
            Stop juggling spreadsheets, apps, and sticky notes. Honeydew brings it all together.
          </p>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="flex gap-4 rounded-lg border bg-card p-5"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <feature.icon className="size-5" />
                </div>
                <div>
                  <h3 className="text-sm font-medium">{feature.title}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Social proof */}
      <section className="border-t">
        <div className="mx-auto max-w-5xl px-4 py-16 text-center md:py-24">
          <p className="text-sm font-medium text-muted-foreground">
            Join homeowners simplifying their home management
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-12">
            <div>
              <p className="text-3xl font-bold">500+</p>
              <p className="mt-1 text-xs text-muted-foreground">Homes managed</p>
            </div>
            <div>
              <p className="text-3xl font-bold">10k+</p>
              <p className="mt-1 text-xs text-muted-foreground">Tasks completed</p>
            </div>
            <div>
              <p className="text-3xl font-bold">99%</p>
              <p className="mt-1 text-xs text-muted-foreground">Uptime</p>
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
