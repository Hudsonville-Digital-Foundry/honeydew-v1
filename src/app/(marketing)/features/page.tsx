import Link from "next/link"
import {
  CheckSquare,
  Wrench,
  FileText,
  HardHat,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"

const sections = [
  {
    icon: CheckSquare,
    title: "Task Management",
    description: "Keep your household running smoothly with a flexible task system designed for homes.",
    bullets: [
      "Create tasks with priorities (low, medium, high) and statuses (to-do, in progress, waiting, done)",
      "Tag and filter tasks to find what you need instantly",
      "Assign tasks to household members with role-based access",
    ],
  },
  {
    icon: Wrench,
    title: "Maintenance Scheduling",
    description: "Set it and forget it. Honeydew tracks recurring maintenance so you never miss a beat.",
    bullets: [
      "Schedule recurring maintenance by days, weeks, months, or years",
      "Get reminders before items are due",
      "Track completion history and auto-schedule next occurrence",
    ],
  },
  {
    icon: FileText,
    title: "Document Storage",
    description: "Every warranty, manual, and receipt — organized and always at your fingertips.",
    bullets: [
      "Upload and store documents with cloud-based storage",
      "Link documents to tasks, maintenance items, and contractors",
      "Search and filter to find what you need fast",
    ],
  },
  {
    icon: HardHat,
    title: "Contractor Management",
    description: "Keep your trusted contacts organized and connected to the work they do.",
    bullets: [
      "Store contact details, company info, and specialties",
      "Link contractors to tasks and maintenance items",
      "Add notes to remember important details about each contractor",
    ],
  },
  {
    icon: Users,
    title: "Household Collaboration",
    description: "Get the whole family on the same page with shared access and roles.",
    bullets: [
      "Invite members via email with role-based permissions",
      "Owner, member, and guest roles for flexible access control",
      "Everyone sees the same tasks, schedules, and documents",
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
              className={`flex flex-col gap-8 md:flex-row md:items-center md:gap-12 ${
                i % 2 === 1 ? "md:flex-row-reverse" : ""
              }`}
            >
              {/* Text */}
              <div className="flex-1">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <section.icon className="size-5" />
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
                      <span className="mt-1 block size-1.5 shrink-0 rounded-full bg-primary" />
                      {bullet}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Image placeholder */}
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
          <h2 className="text-2xl font-bold">See it in action</h2>
          <p className="text-sm text-muted-foreground">
            Start managing your home for free today.
          </p>
          <Button size="lg" asChild>
            <Link href="/register">Get Started</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
