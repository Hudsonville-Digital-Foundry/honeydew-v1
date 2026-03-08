import { requireAuth } from "@/lib/require-auth"
import { getHome } from "@/features/settings/queries"
import { HomeSettings } from "./_components/home-settings"

export default async function HomeSettingsPage() {
  const { role } = await requireAuth()
  const home = await getHome()

  if (!home) return null

  return <HomeSettings home={home} isOwner={role === "owner"} />
}
