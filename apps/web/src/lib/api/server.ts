import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { toApiError } from "./errors";

/**
 * Call the API worker from a Server Component via the Cloudflare Service Binding.
 * Forwards the inbound cookie so Better Auth can validate the session.
 *
 * The `http://internal` origin is a placeholder — service bindings ignore the
 * host and route directly to the bound worker. Using a real origin just keeps
 * the URL parser happy.
 */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { env } = await getCloudflareContext({ async: true });
  const cookieHeader = (await headers()).get("cookie") ?? "";

  const forwardedHeaders = new Headers(init.headers);
  if (cookieHeader && !forwardedHeaders.has("cookie")) {
    forwardedHeaders.set("cookie", cookieHeader);
  }

  const res = await env.API.fetch(
    new Request(`http://internal${path}`, { ...init, headers: forwardedHeaders }),
  );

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
