import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

/**
 * Per-(user, home) UI state. Currently just tracks whether the user has
 * dismissed the dashboard welcome card for this home. Per-home so multi-home
 * users can dismiss independently on each.
 */
export const userHomeState = sqliteTable(
  "user_home_state",
  {
    userId: text("user_id").notNull(),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    welcomeDismissedAt: integer("welcome_dismissed_at", { mode: "timestamp" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.homeId] }) }),
);
