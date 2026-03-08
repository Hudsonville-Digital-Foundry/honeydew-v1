import { requireAuth } from "@/lib/require-auth"
import { getMembers, getPendingInvites } from "@/features/settings/queries"
import { MemberList } from "./_components/member-list"
import { InviteForm } from "./_components/invite-form"
import { PendingInvites } from "./_components/pending-invites"

export default async function MembersSettingsPage() {
  const { role, user } = await requireAuth()
  const isOwner = role === "owner"

  const [members, pendingInvites] = await Promise.all([
    getMembers(),
    isOwner ? getPendingInvites() : Promise.resolve([]),
  ])

  return (
    <div className="flex flex-col gap-8 max-w-lg">
      {isOwner && <InviteForm />}
      {isOwner && pendingInvites.length > 0 && (
        <PendingInvites invites={pendingInvites} />
      )}
      <MemberList
        members={members}
        isOwner={isOwner}
        currentUserId={user.id}
      />
    </div>
  )
}
