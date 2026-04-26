import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { toApiError } from "./errors";

/**
 * Call the API worker from a Server Component.
 *
 * In production (and `bun preview`) the Cloudflare service binding routes the
 * request directly to the bound api worker — no network hop. In `next dev`
 * the OpenNext shim's binding doesn't accept a `Request` instance, so we fall
 * back to a real HTTP fetch against the locally-running api worker (default
 * http://localhost:8787, override via NEXT_PUBLIC_API_URL).
 *
 * Either path forwards the inbound cookie so Better Auth can validate the
 * session.
 */
const LOCAL_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cookieHeader = (await headers()).get("cookie") ?? "";

  const forwardedHeaders = new Headers(init.headers);
  if (cookieHeader && !forwardedHeaders.has("cookie")) {
    forwardedHeaders.set("cookie", cookieHeader);
  }

  let res: Response;
  if (process.env.NODE_ENV === "development") {
    // Dev: hit the local api worker over HTTP.
    res = await fetch(`${LOCAL_API_URL}${path}`, { ...init, headers: forwardedHeaders });
  } else {
    // Prod / preview: service binding (no network).
    const { env } = await getCloudflareContext({ async: true });
    res = await env.API.fetch(
      new Request(`http://internal${path}`, { ...init, headers: forwardedHeaders }),
    );
  }

  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;

  const ct = res.headers.get("Content-Type") ?? "";
  if (!ct.includes("application/json")) return undefined as T;

  return (await res.json()) as T;
}

export const serverApi = {
  get: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: "GET" }),
  post: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, {
      ...init,
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      headers: { "Content-Type": "application/json", ...init?.headers },
    }),
  patch: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, {
      ...init,
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      headers: { "Content-Type": "application/json", ...init?.headers },
    }),
};
