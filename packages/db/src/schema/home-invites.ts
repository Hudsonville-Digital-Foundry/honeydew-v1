import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const homeInvites = sqliteTable(
  "home_invites",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    invitedByUserId: text("invited_by_user_id").notNull(),
    email: text("email").notNull(),
    token: text("token").notNull(),
    role: text("role", { enum: ["owner", "member", "guest"] })
      .notNull()
      .default("member"),
    status: text("status", { enum: ["pending", "accepted", "expired", "revoked"] })
      .notNull()
      .default("pending"),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex("home_invites_token_idx").on(table.token)],
);

export const homeInvitesRelations = relations(homeInvites, ({ one }) => ({
  home: one(homes, { fields: [homeInvites.homeId], references: [homes.id] }),
}));
