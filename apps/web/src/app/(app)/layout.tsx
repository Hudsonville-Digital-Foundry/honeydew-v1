import type { Home } from "@honeydew/core";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { HomeProvider } from "@/lib/providers/home-provider";
import { requireAuth } from "@/lib/require-auth";
import { AppShell } from "./_components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, homeId } = await requireAuth();

  let home: Home | null = null;
  try {
    home = await serverApi.get<Home>(`/v1/homes/${homeId}`);
  } catch (err) {
    // If the API rejects (403/404/etc), fall through to a blank shell rather
    // than crashing the app layout.
    if (!(err instanceof ApiError)) throw err;
  }

  return (
    <HomeProvider
      homeId={homeId}
      userId={user.id}
      userEmail={user.email}
      userName={user.name}
      climateZone={home?.climateZone ?? null}
    >
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
        precedence="default"
      />
      <AppShell>{children}</AppShell>
    </HomeProvider>
  );
}
