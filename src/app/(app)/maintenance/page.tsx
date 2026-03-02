import { Suspense } from "react"
import { getMaintenanceItems, getMaintenanceItem, getHomeMembers } from "@/features/maintenance/queries"
import { MaintenanceTimeline } from "./_components/maintenance-timeline"

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams

  const [items, members, selectedItem] = await Promise.all([
    getMaintenanceItems(),
    getHomeMembers(),
    params.id ? getMaintenanceItem(params.id) : Promise.resolve(null),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Maintenance</h1>
      </div>

      <Suspense>
        <MaintenanceTimeline
          items={items}
          members={members}
          selectedItem={selectedItem}
        />
      </Suspense>
    </div>
  )
}
