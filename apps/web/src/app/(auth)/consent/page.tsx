import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import ConsentForm from "./consent-form";

type SearchParams = Record<string, string | string[] | undefined>;

type MeContext = {
  user: { id: string; email: string; name: string | null; image: string | null };
};

function pickString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  // The OAuth Provider plugin bounces unauthenticated visitors through
  // loginPage before redirecting here, so we don't re-check the session.
  //
  // Display-only fields: the plugin renders client_id + requested scope
  // in the redirect query so the consent page can show what's being
  // authorized. The authoritative state (which client, which scopes, which
  // session) lives in the plugin's server-side signed `oAuthState`; we
  // don't forward anything from the URL back to /oauth2/consent.
  const params = await searchParams;
  const clientId = pickString(params.client_id);
  const scope = pickString(params.scope) ?? "";

  if (!clientId) {
    // Better Auth always includes client_id when redirecting here. If
    // missing, someone hit the page directly — send them to the dashboard.
    redirect("/dashboard");
  }

  const scopes = scope.split(" ").filter(Boolean);

  // Surface the signed-in account so the user can verify they're authorizing
  // from the right account before clicking Allow. The plugin enforces the
  // session server-side; this is purely for display. If the lookup fails
  // (network blip, expired session), we render without the email — the
  // consent POST will still re-validate and fail safely if unauthenticated.
  let signedInAs: { email: string; name: string | null } | null = null;
  try {
    const me = await serverApi.get<MeContext>("/v1/me/context");
    signedInAs = { email: me.user.email, name: me.user.name };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      // Plugin should have bounced through login, but in case it didn't:
      // forward to login and let it round-trip back here with the same
      // OAuth params preserved.
      const next = "/consent?" + new URLSearchParams(params as Record<string, string>).toString();
      redirect(`/login?next=${encodeURIComponent(next)}`);
    }
  }

  return (
    <div className="w-full max-w-md space-y-6 rounded-lg border border-border bg-card p-8 shadow-sm">
      <div>
        <h1 className="text-xl font-medium">Authorize access</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          An application is requesting access to your Honeydew account.
        </p>
      </div>

      {signedInAs ? (
        <div className="rounded-md border border-border bg-muted/40 px-4 py-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Signed in as
          </p>
          <p className="mt-1 text-sm font-medium">
            {signedInAs.name ?? signedInAs.email}
          </p>
          {signedInAs.name ? (
            <p className="text-xs text-muted-foreground">{signedInAs.email}</p>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-2">
        <p className="text-sm font-medium">Client</p>
        <p className="break-all text-sm text-muted-foreground">{clientId}</p>
      </div>

      {scopes.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">Permissions</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {scopes.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <ConsentForm />
    </div>
  );
}
