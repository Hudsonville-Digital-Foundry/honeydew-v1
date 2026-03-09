import { getDashboardData } from "@/features/dashboard/queries"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ClipboardList, AlertTriangle, Wrench, Clock } from "lucide-react"
import Link from "next/link"

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function formatDueDate(date: Date | null): { label: string; overdue: boolean } {
  if (!date) return { label: "No due date", overdue: false }

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfDueDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  )
  const diffMs = startOfDueDate.getTime() - startOfToday.getTime()
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays < 0) return { label: `${Math.abs(diffDays)}d overdue`, overdue: true }
  if (diffDays === 0) return { label: "Due today", overdue: false }
  if (diffDays === 1) return { label: "Due tomorrow", overdue: false }
  return { label: `Due in ${diffDays}d`, overdue: false }
}

const priorityColors: Record<string, string> = {
  high: "text-red-600",
  medium: "text-amber-600",
  low: "text-blue-600",
  none: "text-muted-foreground",
}

export default async function DashboardPage() {
  const data = await getDashboardData()

  const greeting = getGreeting()
  const firstName = data.userName?.split(" ")[0] ?? "there"

  const summaryCards = [
    {
      label: "Open tasks",
      count: data.counts.openTasks,
      icon: ClipboardList,
      href: "/tasks",
    },
    {
      label: "Overdue tasks",
      count: data.counts.overdueTasks,
      icon: AlertTriangle,
      href: "/tasks",
    },
    {
      label: "Upcoming maintenance",
      count: data.counts.upcomingMaintenance,
      icon: Clock,
      href: "/maintenance",
    },
    {
      label: "Overdue maintenance",
      count: data.counts.overdueMaintenance,
      icon: Wrench,
      href: "/maintenance",
    },
  ]

  return (
    <div className="space-y-6">
      {/* Greeting bar */}
      <div>
        <h1 className="text-2xl font-semibold">
          {greeting}, {firstName}
        </h1>
        <p className="text-muted-foreground mt-1">{data.homeName}</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card) => (
          <Link key={card.label} href={card.href} className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <Card className="transition-colors hover:bg-muted/50">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">{card.label}</CardTitle>
                <card.icon className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{card.count}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Attention lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tasks due soon */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tasks due soon</CardTitle>
            <Link
              href="/tasks"
              className="text-sm text-muted-foreground hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.urgentTasks.length > 0 ? (
              <ul className="space-y-3">
                {data.urgentTasks.map((task) => {
                  const due = formatDueDate(task.dueDate)
                  return (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-4"
                    >
                      <span className="truncate font-medium">
                        {task.title}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs ${due.overdue ? "text-red-600" : "text-muted-foreground"}`}
                        >
                          {due.label}
                        </span>
                        {task.priority !== "none" && (
                          <span
                            className={`text-xs font-medium ${priorityColors[task.priority]}`}
                          >
                            {task.priority}
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No tasks yet.{" "}
                <Link href="/tasks" className="underline">
                  Create your first task
                </Link>
              </p>
            )}
          </CardContent>
        </Card>

        {/* Maintenance coming up */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Maintenance coming up</CardTitle>
            <Link
              href="/maintenance"
              className="text-sm text-muted-foreground hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.urgentMaintenance.length > 0 ? (
              <ul className="space-y-3">
                {data.urgentMaintenance.map((item) => {
                  const due = formatDueDate(item.nextDueAt)
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-4"
                    >
                      <span className="truncate font-medium">
                        {item.title}
                      </span>
                      <span
                        className={`text-xs shrink-0 ${due.overdue ? "text-red-600" : "text-muted-foreground"}`}
                      >
                        {due.label}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No maintenance items yet.{" "}
                <Link href="/maintenance" className="underline">
                  Add your first item
                </Link>
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
