import { redirect } from "next/navigation";
import { ApiError } from "./api/errors";
import { serverApi } from "./api/server";

function isLocalApiUnavailable(err: unknown): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  if (!(err instanceof TypeError)) return false;
  if (err.message !== "fetch failed") return false;
  const cause = err.cause as { code?: string } | undefined;
  return cause?.code === "ECONNREFUSED";
}

/**
 * If the request already has a valid Better Auth session, redirect away from
 * the page (login, register, forgot/reset password). Otherwise return so the
 * page can render normally.
 *
 * Pass `target` to override the destination — e.g. login passes the api
 * worker's MCP authorize URL when resuming an OAuth flow.
 */
export async function redirectIfAuthenticated(target = "/dashboard"): Promise<void> {
  try {
    await serverApi.get("/v1/me/context");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return;
    if (isLocalApiUnavailable(err)) return;
    throw err;
  }
  redirect(target);
}
