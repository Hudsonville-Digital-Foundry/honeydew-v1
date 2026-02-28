import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const invites = pgTable("invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  role: text("role", { enum: ["owner", "member", "guest"] })
    .notNull()
    .default("member"),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
