import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DEFAULTS,
} from "@honeydew/core";
import * as schema from "@honeydew/db";
import { OpenAPIHono, z } from "@hono/zod-openapi";
import { and, count, desc, eq, isNull, lt } from "drizzle-orm";
import { getDb } from "../lib/db";
import { conflict, notFound } from "../lib/errors";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();

const CategoryEnum = z.enum(NOTIFICATION_CATEGORIES);
const ChannelEnum = z.enum(NOTIFICATION_CHANNELS);

function parseMetadata(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const NotificationSchema = z
  .object({
    id: z.string(),
    homeId: z.string().nullable(),
    category: CategoryEnum,
    title: z.string(),
    body: z.string().nullable(),
    link: z.string().nullable(),
    metadata: z.unknown().nullable(),
    readAt: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi("Notification");

router.openapi(
  {
    method: "get",
    path: "/v1/notifications",
    tags: ["Notifications"],
    summary: "List the current user's notifications, newest first",
    request: {
      query: z.object({
        cursor: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      }),
    },
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({
              items: z.array(NotificationSchema),
              nextCursor: z.string().nullable(),
            }),
          },
        },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const { cursor, limit } = c.req.valid("query");
    const db = getDb(c.env.DB);

    const conds = [eq(schema.notifications.userId, userId)];
    if (cursor) {
      const cursorMs = Number(cursor);
      if (Number.isFinite(cursorMs)) {
        conds.push(lt(schema.notifications.createdAt, new Date(cursorMs)));
      }
    }

    const rows = await db
      .select()
      .from(schema.notifications)
      .where(and(...conds))
      .orderBy(desc(schema.notifications.createdAt))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const items = sliced.map((r) => ({
      id: r.id,
      homeId: r.homeId,
      category: r.category,
      title: r.title,
      body: r.body,
      link: r.link,
      metadata: parseMetadata(r.metadata),
      readAt: r.readAt ? r.readAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
    const nextCursor = hasMore ? sliced[sliced.length - 1].createdAt.getTime().toString() : null;

    return c.json({ items, nextCursor });
  },
);

router.openapi(
  {
    method: "get",
    path: "/v1/notifications/unread-count",
    tags: ["Notifications"],
    summary: "Count of unread notifications for the current user",
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.object({ count: z.number() }) } },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const [row] = await db
      .select({ value: count() })
      .from(schema.notifications)
      .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
    return c.json({ count: row?.value ?? 0 });
  },
);

router.openapi(
  {
    method: "post",
    path: "/v1/notifications/{id}/read",
    tags: ["Notifications"],
    request: { params: z.object({ id: z.string() }) },
    responses: { 204: { description: "Marked read" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const { id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const result = await db
      .update(schema.notifications)
      .set({ readAt: new Date() })
      .where(and(eq(schema.notifications.id, id), eq(schema.notifications.userId, userId)));
    if (result.meta.changes === 0) throw notFound("Notification");
    return c.body(null, 204);
  },
);

router.openapi(
  {
    method: "post",
    path: "/v1/notifications/read-all",
    tags: ["Notifications"],
    responses: { 204: { description: "All marked read" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    await db
      .update(schema.notifications)
      .set({ readAt: new Date() })
      .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
    return c.body(null, 204);
  },
);

router.openapi(
  {
    method: "delete",
    path: "/v1/notifications/{id}",
    tags: ["Notifications"],
    request: { params: z.object({ id: z.string() }) },
    responses: { 204: { description: "Deleted" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const { id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const result = await db
      .delete(schema.notifications)
      .where(and(eq(schema.notifications.id, id), eq(schema.notifications.userId, userId)));
    if (result.meta.changes === 0) throw notFound("Notification");
    return c.body(null, 204);
  },
);

const PreferencesResponse = z.object({
  categories: z.array(
    z.object({
      category: CategoryEnum,
      channels: z.record(ChannelEnum, z.boolean()),
    }),
  ),
});

router.openapi(
  {
    method: "get",
    path: "/v1/notifications/preferences",
    tags: ["Notifications"],
    summary: "Full notification preference matrix (defaults overlaid with user overrides)",
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: PreferencesResponse } },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const rows = await db
      .select()
      .from(schema.notificationPreferences)
      .where(eq(schema.notificationPreferences.userId, userId));

    const overlay = new Map<string, Map<string, boolean>>();
    for (const row of rows) {
      let categoryMap = overlay.get(row.category);
      if (!categoryMap) {
        categoryMap = new Map();
        overlay.set(row.category, categoryMap);
      }
      categoryMap.set(row.channel, row.enabled);
    }

    const categories = NOTIFICATION_CATEGORIES.map((category) => {
      const defaults = NOTIFICATION_DEFAULTS[category];
      const userOverlay = overlay.get(category);
      const channels: Record<string, boolean> = {};
      for (const channel of NOTIFICATION_CHANNELS) {
        channels[channel] = userOverlay?.get(channel) ?? defaults[channel];
      }
      return { category, channels };
    });

    return c.json({ categories });
  },
);

router.openapi(
  {
    method: "put",
    path: "/v1/notifications/preferences",
    tags: ["Notifications"],
    request: {
      body: {
        content: {
          "application/json": {
            schema: z.object({
              category: CategoryEnum,
              channel: ChannelEnum,
              enabled: z.boolean(),
            }),
          },
        },
      },
    },
    responses: { 204: { description: "Saved" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const { category, channel, enabled } = c.req.valid("json");
    const db = getDb(c.env.DB);

    await db
      .insert(schema.notificationPreferences)
      .values({ userId, category, channel, enabled })
      .onConflictDoUpdate({
        target: [
          schema.notificationPreferences.userId,
          schema.notificationPreferences.category,
          schema.notificationPreferences.channel,
        ],
        set: { enabled, updatedAt: new Date() },
      });

    return c.body(null, 204);
  },
);

router.openapi(
  {
    method: "get",
    path: "/v1/notifications/push/vapid-public-key",
    tags: ["Notifications"],
    summary: "Public VAPID key for browser push subscriptions",
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": { schema: z.object({ publicKey: z.string() }) },
        },
      },
    },
  },
  async (c) => {
    if (!c.env.NOTIFICATIONS) return c.json({ publicKey: "" });
    try {
      const res = await c.env.NOTIFICATIONS.fetch(
        new Request("http://internal/__vapid-public-key"),
      );
      if (!res.ok) return c.json({ publicKey: "" });
      const data = (await res.json()) as { publicKey: string };
      return c.json({ publicKey: data.publicKey ?? "" });
    } catch {
      return c.json({ publicKey: "" });
    }
  },
);

router.openapi(
  {
    method: "post",
    path: "/v1/notifications/push/subscribe",
    tags: ["Notifications"],
    request: {
      body: {
        content: {
          "application/json": {
            schema: z.object({
              endpoint: z.string().url(),
              p256dh: z.string(),
              auth: z.string(),
              userAgent: z.string().nullish(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.object({ id: z.string() }) } },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const { endpoint, p256dh, auth, userAgent } = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [existing] = await db
      .select()
      .from(schema.pushSubscriptions)
      .where(eq(schema.pushSubscriptions.endpoint, endpoint))
      .limit(1);

    if (existing) {
      // Endpoints are not secrets — never silently re-bind to a different user.
      // The prior owner unsubscribes; the browser then re-subscribes with a
      // fresh endpoint.
      if (existing.userId !== userId) throw conflict("Endpoint already registered");
      await db
        .update(schema.pushSubscriptions)
        .set({ p256dh, auth, userAgent: userAgent ?? null, lastSeenAt: new Date() })
        .where(eq(schema.pushSubscriptions.id, existing.id));
      return c.json({ id: existing.id });
    }

    const id = crypto.randomUUID();
    await db.insert(schema.pushSubscriptions).values({
      id,
      userId,
      endpoint,
      p256dh,
      auth,
      userAgent: userAgent ?? null,
    });
    return c.json({ id });
  },
);

router.openapi(
  {
    method: "get",
    path: "/v1/notifications/push/subscriptions",
    tags: ["Notifications"],
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({
              items: z.array(
                z.object({
                  id: z.string(),
                  endpoint: z.string(),
                  userAgent: z.string().nullable(),
                  createdAt: z.string(),
                  lastSeenAt: z.string(),
                }),
              ),
            }),
          },
        },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const rows = await db
      .select({
        id: schema.pushSubscriptions.id,
        endpoint: schema.pushSubscriptions.endpoint,
        userAgent: schema.pushSubscriptions.userAgent,
        createdAt: schema.pushSubscriptions.createdAt,
        lastSeenAt: schema.pushSubscriptions.lastSeenAt,
      })
      .from(schema.pushSubscriptions)
      .where(eq(schema.pushSubscriptions.userId, userId))
      .orderBy(desc(schema.pushSubscriptions.lastSeenAt));
    return c.json({
      items: rows.map((r) => ({
        id: r.id,
        endpoint: r.endpoint,
        userAgent: r.userAgent,
        createdAt: r.createdAt.toISOString(),
        lastSeenAt: r.lastSeenAt.toISOString(),
      })),
    });
  },
);

router.openapi(
  {
    method: "delete",
    path: "/v1/notifications/push/subscriptions/{id}",
    tags: ["Notifications"],
    request: { params: z.object({ id: z.string() }) },
    responses: { 204: { description: "Deleted" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const { id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [existing] = await db
      .select({ id: schema.pushSubscriptions.id })
      .from(schema.pushSubscriptions)
      .where(and(eq(schema.pushSubscriptions.id, id), eq(schema.pushSubscriptions.userId, userId)))
      .limit(1);
    if (!existing) throw notFound("Subscription not found");
    await db.delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.id, id));
    return c.body(null, 204);
  },
);

export default router;
