import { Suspense } from "react"
import { getTasks, getTags, getHomeMembers, getTask } from "@/features/tasks/queries"
import { TaskList } from "./task-list"

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams
  const filters = {
    status: params.status as
      | "todo"
      | "in_progress"
      | "waiting"
      | "done"
      | undefined,
    priority: params.priority as
      | "none"
      | "low"
      | "medium"
      | "high"
      | undefined,
    assigneeId: params.assignee,
    tagId: params.tag,
  }

  const [tasksData, tags, members, selectedTask] = await Promise.all([
    getTasks(filters),
    getTags(),
    getHomeMembers(),
    params.id ? getTask(params.id) : Promise.resolve(null),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tasks</h1>
      </div>

      <Suspense>
        <TaskList
          tasks={tasksData}
          tags={tags}
          members={members}
          filters={params}
          selectedTask={selectedTask}
        />
      </Suspense>
    </div>
  )
}
