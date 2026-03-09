import { requireAuth } from "@/lib/require-auth"
import { ProfileForm } from "./_components/profile-form"
import { ChangePasswordForm } from "./_components/change-password-form"

export default async function ProfileSettingsPage() {
  const { user } = await requireAuth()

  return (
    <div className="flex flex-col gap-8 max-w-lg">
      <ProfileForm user={{ name: user.name, email: user.email }} />
      <ChangePasswordForm />
    </div>
  )
}
