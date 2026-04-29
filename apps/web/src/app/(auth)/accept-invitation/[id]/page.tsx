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

  // Guard: must be signed in to accept. If unauthenticated, send the user to
  // /login with the current path as the redirect so they come right back here.
  try {
    await serverApi.get<MeContext>("/v1/me/context");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirect(`/login?redirect=${encodeURIComponent(`/accept-invitation/${id}`)}`);
    }
    throw err;
  }

  return <AcceptInvitationForm invitationId={id} />;
}
