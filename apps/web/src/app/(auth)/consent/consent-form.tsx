"use client";

import { useState } from "react";
import { Button } from "@honeydew/ui/components/button";

const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app";

/**
 * Consent form for the OAuth Provider plugin (Better Auth).
 *
 * Contract (verified against @better-auth/oauth-provider source):
 *   POST /api/auth/oauth2/consent
 *     body  { accept: boolean, scope?: string }
 *     reply { redirect: true, url: string }    (sent as JSON because we set
 *                                                Accept: application/json)
 *
 * CSRF / state binding is handled server-side, not by us:
 *   - The plugin holds the original /oauth2/authorize query in a
 *     server-side, signed `oAuthState` keyed off the session cookie.
 *   - sessionMiddleware on the consent endpoint requires that same cookie,
 *     so a cross-site form post without the cookie is rejected.
 *   - There is no `code` or `consent_challenge` token to bind here — the
 *     redirect URL the plugin returns already contains the issued
 *     authorization code bound to the verified session + client.
 *
 * We deliberately only send `{ accept }`. We do NOT forward
 * window.location.search; the plugin reads from the signed server-side
 * state, not the body.
 */
export default function ConsentForm() {
  const [loading, setLoading] = useState<"accept" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(accept: boolean) {
    setError(null);
    setLoading(accept ? "accept" : "deny");
    try {
      const res = await fetch(`${API_ORIGIN}/api/auth/oauth2/consent`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ accept }),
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
