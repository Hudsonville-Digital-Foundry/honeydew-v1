import Image from "next/image"
import { redirect } from "next/navigation"
import { eq } from "drizzle-orm"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { db } from "@/db"
import { invites, homes } from "@/db/schema"
import { acceptInvite } from "@/features/home/actions"
import { Button } from "@/components/ui/button"

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params

  const invite = await db.query.invites.findFirst({
    where: eq(invites.token, token),
  })

  if (!invite || invite.expiresAt < new Date()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40">
        <div className="w-full max-w-sm flex flex-col items-center gap-4 text-center p-4">
          <Image src="/icon.png" alt="Honeydew" width={48} height={28} />
          <p className="text-sm text-muted-foreground">
            This invite link is invalid or has expired.
          </p>
        </div>
      </div>
    )
  }

  if (invite.acceptedAt) {
    redirect("/dashboard")
  }

  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    redirect(`/register?invite=${token}`)
  }

  const home = await db.query.homes.findFirst({
    where: eq(homes.id, invite.homeId),
  })

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40">
      <div className="w-full max-w-sm flex flex-col items-center gap-6 text-center p-4">
        <Image src="/icon.png" alt="Honeydew" width={48} height={28} />
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold">You&apos;ve been invited</h1>
          <p className="text-sm text-muted-foreground">
            Join <strong>{home?.name}</strong> on Honeydew
          </p>
        </div>
        <form action={acceptInvite.bind(null, token)}>
          <Button type="submit" size="lg" className="w-full">
            Accept invitation
          </Button>
        </form>
      </div>
    </div>
  )
}
