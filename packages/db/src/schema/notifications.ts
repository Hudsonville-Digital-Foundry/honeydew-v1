import { NOTIFICATION_CATEGORIES, NOTIFICATION_CHANNELS } from "@honeydew/core";
import { relations } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "./auth.generated";
import { homes } from "./homes";

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    homeId: text("home_id").references(() => homes.id, { onDelete: "cascade" }),
    category: text("category", { enum: NOTIFICATION_CATEGORIES }).notNull(),
    title: text("title").notNull(),
    body: text("body"),
    link: text("link"),
    metadata: text("metadata"),
    readAt: integer("read_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("notifications_user_created_idx").on(table.userId, table.createdAt),
    index("notifications_user_read_idx").on(table.userId, table.readAt),
  ],
);

export const notificationPreferences = sqliteTable(
  "notification_preferences",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    category: text("category", { enum: NOTIFICATION_CATEGORIES }).notNull(),
    channel: text("channel", { enum: NOTIFICATION_CHANNELS }).notNull(),
    enabled: integer("enabled", { mode: "boolean" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (table) => [primaryKey({ columns: [table.userId, table.category, table.channel] })],
);

export const pushSubscriptions = sqliteTable(
  "push_subscriptions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("push_subscriptions_user_idx").on(table.userId)],
);

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(user, { fields: [notifications.userId], references: [user.id] }),
  home: one(homes, { fields: [notifications.homeId], references: [homes.id] }),
}));

export const pushSubscriptionsRelations = relations(pushSubscriptions, ({ one }) => ({
  user: one(user, { fields: [pushSubscriptions.userId], references: [user.id] }),
}));

/**
 * Dead-letter capture for the notifications queue. A row is written when a
 * queue message exceeds its retry budget — the consumer's DLQ handler stores
 * the kind, full payload, and last error so an operator can inspect, replay,
 * or discard. See `apps/notifications/src/queue.ts` for the producer side and
 * the runbook in CLAUDE.md for replay procedure.
 */
export const notificationFailures = sqliteTable(
  "notification_failures",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    queueName: text("queue_name").notNull(),
    kind: text("kind").notNull(),
    schemaVersion: integer("schema_version").notNull(),
    payload: text("payload").notNull(),
    attempts: integer("attempts").notNull(),
    lastError: text("last_error"),
    failedAt: integer("failed_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    replayedAt: integer("replayed_at", { mode: "timestamp" }),
  },
  (table) => [index("notification_failures_failed_idx").on(table.failedAt)],
);
