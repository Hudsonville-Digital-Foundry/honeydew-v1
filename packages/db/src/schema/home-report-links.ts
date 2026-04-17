import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const homeReportLinks = sqliteTable(
  "home_report_links",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    createdByUserId: text("created_by_user_id").notNull(),
    token: text("token").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    revokedAt: integer("revoked_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex("home_report_links_token_idx").on(table.token)],
);

export const homeReportLinksRelations = relations(homeReportLinks, ({ one }) => ({
  home: one(homes, { fields: [homeReportLinks.homeId], references: [homes.id] }),
}));
