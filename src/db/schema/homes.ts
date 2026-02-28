import { pgTable, uuid, text, timestamp, primaryKey } from "drizzle-orm/pg-core"

export const homes = pgTable("homes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  address: text("address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const homeMembers = pgTable(
  "home_members",
  {
    homeId: uuid("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(), // references Better Auth users.id (string)
    role: text("role", { enum: ["owner", "member", "guest"] })
      .notNull()
      .default("member"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.homeId, t.userId] })]
)
