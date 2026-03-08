import { SettingsNav } from "./_components/settings-nav"

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage your home and account settings.
        </p>
      </div>
      <SettingsNav />
      <div>{children}</div>
    </div>
  )
}
