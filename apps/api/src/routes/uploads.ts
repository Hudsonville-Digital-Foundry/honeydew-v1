import * as schema from "@honeydew/db";
import { OpenAPIHono } from "@hono/zod-openapi";
import { eq } from "drizzle-orm";
import { getDb } from "../lib/db";
import { ApiError } from "../lib/errors";
import { deleteFromR2, streamFromR2, uploadToR2 } from "../lib/r2";
import {
  FILE_RESPONSE_HEADERS,
  safeContentDisposition,
  validateUpload,
} from "../lib/upload-safety";
import { homeMiddleware, requireOwner } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();

// Home-image WRITE endpoints (POST, DELETE) call homeMiddleware inline so
// userRole is set for requireOwner(). The GET endpoint stays public — same
// model as avatars (URL contains an unguessable id).
router.use("/v1/uploads/home-image/:homeId", async (c, next) => {
  if (c.req.method === "GET") return next();
  return homeMiddleware(c, next);
});

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_HOME_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

function avatarKey(userId: string): string {
  return `avatars/${userId}`;
}

function homeImageKey(homeId: string): string {
  return `home-images/${homeId}`;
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
  if (file.size > MAX_AVATAR_BYTES) {
    throw new ApiError(422, "VALIDATION_ERROR", `Avatar exceeds ${MAX_AVATAR_BYTES} bytes`);
  }

  // Mime allowlist + magic-byte check — same threat model as the documents
  // route. validateUpload also enforces the mime allowlist (which restricts
  // avatars to actual image formats, no SVG / HTML).
  const claimedType = file.type || "application/octet-stream";
  const validationError = await validateUpload(file, claimedType);
  if (validationError) {
    throw new ApiError(422, "VALIDATION_ERROR", validationError);
  }
  if (!claimedType.startsWith("image/")) {
    throw new ApiError(422, "VALIDATION_ERROR", "Avatar must be an image");
  }

  const key = avatarKey(userId);
  await uploadToR2(c.env.FILES, key, file.stream(), claimedType);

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
      "Content-Disposition": safeContentDisposition(`avatar-${userId}`, streamed.contentType),
      "Cache-Control": "public, max-age=300",
      ...FILE_RESPONSE_HEADERS,
    },
  });
});

/**
 * Remove the current user's avatar. Caller is expected to clear `user.image`
 * via Better Auth's updateUser separately.
 */
router.delete("/v1/uploads/avatar", async (c) => {
  const userId = c.get("userId");
  await deleteFromR2(c.env.FILES, avatarKey(userId)).catch((err) => {
    console.error("[uploads] avatar delete failed:", { userId, error: err });
  });
  return c.body(null, 204);
});

// ─── Home images ─────────────────────────────────────────────────────────

/**
 * Upload (or replace) a home's photo. Owner role required. Setting a photo
 * clears any picked icon — they're mutually exclusive at the application
 * level.
 */
router.post("/v1/uploads/home-image/:homeId", async (c) => {
  requireOwner(c.get("userRole"));
  const homeId = c.req.param("homeId");

  const form = await c.req.formData();
  const file = form.get("file") as unknown as File | string | null;

  if (!(file instanceof File)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Missing 'file' field");
  }
  if (file.size > MAX_HOME_IMAGE_BYTES) {
    throw new ApiError(422, "VALIDATION_ERROR", `Home image exceeds ${MAX_HOME_IMAGE_BYTES} bytes`);
  }

  const claimedType = file.type || "application/octet-stream";
  const validationError = await validateUpload(file, claimedType);
  if (validationError) {
    throw new ApiError(422, "VALIDATION_ERROR", validationError);
  }
  if (!claimedType.startsWith("image/")) {
    throw new ApiError(422, "VALIDATION_ERROR", "Home image must be an image");
  }

  const key = homeImageKey(homeId);
  await uploadToR2(c.env.FILES, key, file.stream(), claimedType);

  const origin = new URL(c.req.url).origin;
  const url = `${origin}/v1/uploads/home-image/${homeId}`;

  // Mirror the URL onto the home row and clear any chosen icon.
  const db = getDb(c.env.DB);
  await db
    .update(schema.homes)
    .set({ imageUrl: url, iconKey: null })
    .where(eq(schema.homes.id, homeId));

  return c.json({ url }, 201);
});

/**
 * Stream a home's photo. Public read by homeId — same model as avatars
 * (URL contains an unguessable id; if you have the URL you can fetch).
 */
router.get("/v1/uploads/home-image/:homeId", async (c) => {
  const homeId = c.req.param("homeId");
  const streamed = await streamFromR2(c.env.FILES, homeImageKey(homeId));
  if (!streamed) return c.notFound();

  return new Response(streamed.body, {
    headers: {
      "Content-Type": streamed.contentType,
      "Content-Length": streamed.size.toString(),
      "Content-Disposition": safeContentDisposition(`home-${homeId}`, streamed.contentType),
      "Cache-Control": "public, max-age=300",
      ...FILE_RESPONSE_HEADERS,
    },
  });
});

/**
 * Remove a home's photo and clear the imageUrl on the row. The home falls
 * back to its iconKey (or the rendered default) afterwards.
 */
router.delete("/v1/uploads/home-image/:homeId", async (c) => {
  requireOwner(c.get("userRole"));
  const homeId = c.req.param("homeId");

  await deleteFromR2(c.env.FILES, homeImageKey(homeId)).catch((err) => {
    console.error("[uploads] home image delete failed:", { homeId, error: err });
  });

  const db = getDb(c.env.DB);
  await db
    .update(schema.homes)
    .set({ imageUrl: null })
    .where(eq(schema.homes.id, homeId));

  return c.body(null, 204);
});

export default router;
