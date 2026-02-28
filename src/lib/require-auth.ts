import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { eq } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { db } from "@/db"
import { homeMembers } from "@/db/schema"

export async function requireAuth() {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    redirect("/login")
  }

  const member = await db.query.homeMembers.findFirst({
    where: eq(homeMembers.userId, session.user.id),
  })

  if (!member) {
    redirect("/onboarding")
  }

  return {
    user: session.user,
    homeId: member.homeId,
    role: member.role,
  }
}
