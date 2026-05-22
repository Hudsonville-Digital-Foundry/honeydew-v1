"use client";

import { useState } from "react";
import { Button } from "@honeydew/ui/components/button";

const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app";

/**
 * Consent form for the OAuth Provider plugin (Better Auth).
 *
 * Contract (verified against @better-auth/oauth-provider/dist/client.mjs +
 * dist/index.mjs):
 *   POST /api/auth/oauth2/consent
 *     body  { accept: boolean, oauth_query: string, scope?: string }
 *     reply { redirect: true, url: string }
 *
 * `oauth_query` is the *signed prefix* of the authorize URL's query — all
 * params up to and including `sig=...`. The plugin's `oauthProviderClient`
 * fetch hook builds it by walking URLSearchParams entries until it hits the
 * sig param. The server uses it to recover the original authorize request
 * (client_id, redirect_uri, scope, code_challenge, state, etc.) plus its
 * HMAC signature so consent can't be forged for a different request.
 *
 * Session cookie still required — `sessionMiddleware` rejects unauthenticated
 * POSTs.
 */
function buildSignedOAuthQuery(search: string): string | undefined {
  const params = new URLSearchParams(search);
  if (!params.has("sig")) return undefined;
  const signed = new URLSearchParams();
  for (const [key, value] of params.entries()) {
    signed.append(key, value);
    if (key === "sig") break;
  }
  return signed.toString();
}

export default function ConsentForm() {
  const [loading, setLoading] = useState<"accept" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(accept: boolean) {
    setError(null);
    setLoading(accept ? "accept" : "deny");
    try {
      const oauthQuery = buildSignedOAuthQuery(window.location.search);
      if (!oauthQuery) {
        throw new Error("Missing OAuth request signature — open the consent screen from your client.");
      }
      const res = await fetch(`${API_ORIGIN}/api/auth/oauth2/consent`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ accept, oauth_query: oauthQuery }),
      });
      const data = (await res.json().catch(() => null)) as
        | { redirect?: boolean; url?: string }
        | null;
      if (!res.ok || !data?.url) {
        throw new Error("Authorization failed");
      }
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authorization failed");
      setLoading(null);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button className="w-full" onClick={() => decide(true)} disabled={loading !== null}>
        {loading === "accept" ? "Authorizing…" : "Allow"}
      </Button>
      <Button
        className="w-full"
        variant="outline"
        onClick={() => decide(false)}
        disabled={loading !== null}
      >
        {loading === "deny" ? "Cancelling…" : "Deny"}
      </Button>
    </div>
  );
}
