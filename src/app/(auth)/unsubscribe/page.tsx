import Image from "next/image"
import Link from "next/link"
import { unsubscribeFromReminders } from "@/features/settings/actions"

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams
  let success = false

  if (token) {
    try {
      await unsubscribeFromReminders(token)
      success = true
    } catch {
      // Invalid token — show error state
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40">
      <div className="w-full max-w-sm flex flex-col items-center gap-4 text-center p-4">
        <Image src="/icon.png" alt="Honeydew" width={48} height={28} />
        {success ? (
          <>
            <h1 className="text-lg font-semibold">You&apos;ve been unsubscribed</h1>
            <p className="text-sm text-muted-foreground">
              You won&apos;t receive maintenance reminder emails anymore. You can
              re-enable them in{" "}
              <Link
                href="/settings/notifications"
                className="underline underline-offset-4 hover:text-foreground"
              >
                notification settings
              </Link>
              .
            </p>
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold">Invalid link</h1>
            <p className="text-sm text-muted-foreground">
              This unsubscribe link is invalid. You can manage your notification
              preferences in{" "}
              <Link
                href="/settings/notifications"
                className="underline underline-offset-4 hover:text-foreground"
              >
                settings
              </Link>
              .
            </p>
          </>
        )}
      </div>
    </div>
  )
}
