import type { Home } from "@honeydew/core";
import { Toaster } from "@honeydew/ui";
import { PushBootstrap } from "@/components/notifications/push-bootstrap";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { HomeProvider } from "@/lib/providers/home-provider";
import { QueryProvider } from "@/lib/providers/query-provider";
import { requireAuth } from "@/lib/require-auth";
import { AppShell } from "./_components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, organizationId, homeId, role } = await requireAuth();

  let home: Home | null = null;
  try {
    home = await serverApi.get<Home>(`/v1/homes/${homeId}`);
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
  }

  return (
    <QueryProvider>
      <HomeProvider
        homeId={homeId}
        organizationId={organizationId}
        userId={user.id}
        userEmail={user.email}
        userName={user.name}
        userImage={user.image}
        climateZone={home?.climateZone ?? null}
        role={role}
      >
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          precedence="default"
        />
        <AppShell>{children}</AppShell>
        <Toaster richColors position="bottom-right" />
        <PushBootstrap />
      </HomeProvider>
    </QueryProvider>
  );
}
