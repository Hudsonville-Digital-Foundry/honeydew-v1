import { OpenAPIHono } from "@hono/zod-openapi";
import { ApiError } from "../lib/errors";
import { deleteFromR2, streamFromR2, uploadToR2 } from "../lib/r2";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

function avatarKey(userId: string): string {
  return `avatars/${userId}`;
}

/**
 * Upload (or replace) the current user's avatar. Returns the canonical URL the
 * client should persist as `user.image` via Better Auth's updateUser.
 *
 * Authorization: any authenticated user can upload their own avatar.
 */
router.post("/v1/uploads/avatar", async (c) => {
  const userId = c.get("userId");

  const form = await c.req.formData();
  const file = form.get("file") as unknown as File | string | null;

  if (!(file instanceof File)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Missing 'file' field");
  }
  if (!file.type.startsWith("image/")) {
    throw new ApiError(422, "VALIDATION_ERROR", "Avatar must be an image");
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new ApiError(422, "VALIDATION_ERROR", `Avatar exceeds ${MAX_AVATAR_BYTES} bytes`);
  }

  const key = avatarKey(userId);
  await uploadToR2(c.env.FILES, key, file.stream(), file.type);

  // The api worker's public URL serves the avatar back. We point user.image at
  // the same origin the api responds on so the link works in any context.
  const origin = new URL(c.req.url).origin;
  return c.json({ url: `${origin}/v1/uploads/avatar/${userId}` }, 201);
});

/**
 * Stream a user's avatar from R2. Public read — anyone with the URL can fetch
 * it (e.g. linked from an email), but the URL contains the userId so it isn't
 * enumerable without knowing it.
 */
router.get("/v1/uploads/avatar/:userId", async (c) => {
  const userId = c.req.param("userId");
  const streamed = await streamFromR2(c.env.FILES, avatarKey(userId));
  if (!streamed) return c.notFound();

  return new Response(streamed.body, {
    headers: {
      "Content-Type": streamed.contentType,
      "Content-Length": streamed.size.toString(),
      "Cache-Control": "public, max-age=300",
    },
  });
});

/**
 * Remove the current user's avatar. Caller is expected to clear `user.image`
 * via Better Auth's updateUser separately.
 */
router.delete("/v1/uploads/avatar", async (c) => {
  const userId = c.get("userId");
  await deleteFromR2(c.env.FILES, avatarKey(userId)).catch(() => {});
  return c.body(null, 204);
});

export default router;
