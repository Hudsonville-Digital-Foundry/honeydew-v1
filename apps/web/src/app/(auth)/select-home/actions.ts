"use server";

import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { setHomeCookie } from "@/lib/home-cookie";

type Home = {
  id: string;
  organizationId: string;
};

/**
 * Pin the chosen home as the active home (via cookie), optionally store it as
 * the user's default, mirror the active organization back to Better Auth, and
 * redirect to the dashboard.
 */
export async function selectHome(formData: FormData): Promise<void> {
  const homeId = formData.get("homeId");
  const makeDefault = formData.get("makeDefault") === "on";
  if (typeof homeId !== "string" || !homeId) redirect("/select-home");

  // Verify the user can access the chosen home before pinning.
  let home: Home;
  try {
    home = await serverApi.get<Home>(`/v1/homes/${homeId}`);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      redirect("/select-home");
    }
    throw err;
  }

  await setHomeCookie(home.id);

  // Mirror Better Auth's active organization to match the chosen home.
  try {
    await serverApi.post("/api/auth/organization/set-active", {
      organizationId: home.organizationId,
    });
  } catch {
    // Best-effort sync; requireAuth will retry on the next request.
  }

  if (makeDefault) {
    try {
      await serverApi.patch("/v1/me/settings", { defaultHomeId: home.id });
    } catch {
      // Non-blocking — the cookie already pins the choice.
    }
  }

  redirect("/dashboard");
}
