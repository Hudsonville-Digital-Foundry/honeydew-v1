import { redirect } from "next/navigation";
import ConsentForm from "./consent-form";

type SearchParams = Record<string, string | string[] | undefined>;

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

  return (
    <div className="w-full max-w-md space-y-6 rounded-lg border border-border bg-card p-8 shadow-sm">
      <div>
        <h1 className="text-xl font-medium">Authorize access</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          An application is requesting access to your Honeydew account.
        </p>
      </div>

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
