import type { Metadata } from "next"
import Link from "next/link"
import {
  CheckSquare,
  Wrench,
  FileText,
  HardHat,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Features — Honeydew | Tasks, Maintenance, Documents & Contractors",
  description:
    "Explore Honeydew's home management features: task tracking, maintenance scheduling, document storage, contractor management, and household collaboration.",
  openGraph: {
    title: "Features — Honeydew | Tasks, Maintenance, Documents & Contractors",
    description:
      "Explore Honeydew's home management features: task tracking, maintenance scheduling, document storage, contractor management, and household collaboration.",
    siteName: "Honeydew",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Features — Honeydew | Tasks, Maintenance, Documents & Contractors",
    description:
      "Explore Honeydew's home management features: task tracking, maintenance scheduling, document storage, contractor management, and household collaboration.",
  },
}

const sections = [
  {
    icon: CheckSquare,
    title: "Task Management",
    description:
      "Keep your household running smoothly with a shared task system everyone can use.",
    bullets: [
      "Organize your to-do list your way — set priorities, track progress, and stay on top of what matters",
      "Tag and filter tasks to find what you need in seconds",
      "Assign tasks to household members so everyone knows their part",
    ],
  },
  {
    icon: Wrench,
    title: "Maintenance Scheduling",
    description:
      "Set it and forget it. Honeydew tracks recurring maintenance so you never miss a beat.",
    bullets: [
      "Schedule recurring maintenance by days, weeks, months, or years",
      "Get reminders before items are due — no more surprise breakdowns",
      "Track what you've done and automatically schedule what's next",
    ],
  },
  {
    icon: FileText,
    title: "Document Storage",
    description:
      "Every warranty, manual, and receipt — organized and always at your fingertips.",
    bullets: [
      "Upload and store documents securely in the cloud",
      "Link documents to tasks, maintenance items, and contractors so everything stays connected",
      "Find what you need fast with search and filters",
    ],
  },
  {
    icon: HardHat,
    title: "Contractor Management",
    description:
      "Keep your trusted contacts organized and connected to the work they do.",
    bullets: [
      "Store contact details, company info, and specialties in one place",
      "Link contractors to tasks and maintenance items for easy reference",
      "Add notes so you remember the details that matter",
    ],
  },
  {
    icon: Users,
    title: "Household Collaboration",
    description:
      "Get the whole family on the same page with shared access for everyone.",
    bullets: [
      "Invite household members by email — they're set up in seconds",
      "Give everyone the right level of access, from full control to view-only",
      "Everyone sees the same tasks, schedules, and documents — no more miscommunication",
    ],
  },
]

export default function FeaturesPage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-4 py-16 text-center md:py-24">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
          Everything you need to manage your home
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
          From daily tasks to annual maintenance, Honeydew keeps your home
          organized and your household in sync.
        </p>
      </section>

      {/* Feature sections */}
      {sections.map((section, i) => (
        <section
          key={section.title}
          className={i % 2 === 0 ? "border-t bg-muted/30" : "border-t"}
        >
          <div className="mx-auto max-w-5xl px-4 py-16 md:py-20">
            <div
              className={cn(
                "flex flex-col gap-8 md:flex-row md:items-center md:gap-12",
                i % 2 === 1 && "md:flex-row-reverse",
              )}
            >
              {/* Text */}
              <div className="flex-1">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <section.icon className="size-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-xl font-bold">{section.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {section.description}
                </p>
                <ul className="mt-4 flex flex-col gap-2">
                  {section.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-start gap-2 text-xs text-muted-foreground"
                    >
                      <span aria-hidden="true" className="mt-1 block size-1.5 shrink-0 rounded-full bg-primary" />
                      {bullet}
                    </li>
                  ))}
                </ul>
              </div>

              {/* TODO: replace with real feature screenshot */}
              <div className="flex-1">
                <div className="aspect-[4/3] rounded-lg border border-dashed bg-muted/50 flex items-center justify-center text-xs text-muted-foreground">
                  {section.title} screenshot
                </div>
              </div>
            </div>
          </div>
        </section>
      ))}

      {/* CTA */}
      <section className="border-t bg-primary/5">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 py-16 text-center md:py-24">
          <h2 className="text-2xl font-bold">
            Ready to get organized?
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
