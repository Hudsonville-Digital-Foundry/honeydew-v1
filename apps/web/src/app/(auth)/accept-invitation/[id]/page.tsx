import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { AcceptInvitationForm } from "./_components/accept-invitation-form";

export const dynamic = "force-dynamic";

type MeContext = {
  user: { id: string; email: string };
};

export default async function AcceptInvitationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const loginRedirect = `/login?redirect=${encodeURIComponent(`/accept-invitation/${id}`)}`;

  try {
    await serverApi.get<MeContext>("/v1/me/context");
  } catch (err) {
    // 401 = not signed in. Anything else (5xx, network) probably also means
    // we can't validate a session right now — sending the user through
    // /login is safer than rendering Next.js's framework crash page.
    if (err instanceof ApiError && err.status !== 401) {
      console.error("[accept-invitation] /v1/me/context failed:", err);
    }
    redirect(loginRedirect);
  }

  return <AcceptInvitationForm invitationId={id} />;
}
