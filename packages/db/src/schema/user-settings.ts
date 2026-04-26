import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

/**
 * Per-user settings. Currently just tracks the user's default home (used to
 * resolve the active home when no cookie is set and the user has access to
 * multiple homes across one or more organizations).
 */
export const userSettings = sqliteTable("user_settings", {
  userId: text("user_id").primaryKey(),
  defaultHomeId: text("default_home_id").references(() => homes.id, {
    onDelete: "set null",
  }),
});
