import type { Env, ToolCtx } from "./types";

/**
 * Call the api worker via service binding, forwarding the user's Bearer token
 * so api-side authMiddleware authenticates as the same user. Throws ApiError
 * on non-2xx so tool handlers can return a clean error string.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  env: Env,
  bearer: string,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers = new Headers({
    Authorization: `Bearer ${bearer}`,
    "Content-Type": "application/json",
  });
  const url = `http://internal${path}`;
  const res = await env.API.fetch(
    new Request(url, {
      method: init.method ?? "GET",
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    }),
  );
  if (!res.ok) {
    let message = res.statusText || "Request failed";
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body?.error?.message) message = body.error.message;
    } catch {
      // non-JSON
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(ctx: ToolCtx, path: string) => request<T>(ctx.env, ctx.bearer, path),
  post: <T>(ctx: ToolCtx, path: string, body: unknown) =>
    request<T>(ctx.env, ctx.bearer, path, { method: "POST", body }),
  patch: <T>(ctx: ToolCtx, path: string, body: unknown) =>
    request<T>(ctx.env, ctx.bearer, path, { method: "PATCH", body }),
  delete: <T = void>(ctx: ToolCtx, path: string) =>
    request<T>(ctx.env, ctx.bearer, path, { method: "DELETE" }),
};
