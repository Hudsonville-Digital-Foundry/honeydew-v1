import { requireAuth } from "@/lib/require-auth";
import { AppShell } from "./_components/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, homeId } = await requireAuth();

  return (
    <AppShell homeName={user.name} homeId={homeId}>
      {children}
    </AppShell>
  );
}
