import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { organization } from "./auth.generated";

/**
 * Per-organization (household) billing state. One row per org, created when
 * the org is created with status='trialing' and a 7-day trial.
 *
 * Polar is the source of truth for subscription state — this table mirrors it
 * via webhooks for fast reads and to avoid hitting Polar on every request.
 *
 * See docs/superpowers/specs/2026-04-29-monetization-design.md.
 */
export const orgBilling = sqliteTable("org_billing", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),

  // Polar identifiers
  polarCustomerId: text("polar_customer_id"),
  polarSubscriptionId: text("polar_subscription_id"),

  // Effective state
  // - trialing  : within 7-day trial, no sub yet (effective tier = Family)
  // - active    : paid sub, current
  // - past_due  : payment failed, in Polar's retry window (effective tier = Family during grace)
  // - canceled  : sub ended (effective tier = Free)
  // - free      : trial expired without conversion (effective tier = Free)
  status: text("status", {
    enum: ["trialing", "active", "past_due", "canceled", "free"],
  })
    .notNull()
    .default("trialing"),

  plan: text("plan", {
    enum: ["family_monthly", "family_annual", "founder_monthly", "founder_annual"],
  }),

  // First 50 paid conversions get this flag set forever — lifetime price-lock
  // is honored on plan changes within the founder family.
  isFounder: integer("is_founder", { mode: "boolean" }).notNull().default(false),

  trialEndsAt: integer("trial_ends_at", { mode: "timestamp" }).notNull(),
  currentPeriodEndsAt: integer("current_period_ends_at", { mode: "timestamp" }),
  cancelAtPeriodEnd: integer("cancel_at_period_end", { mode: "boolean" }).notNull().default(false),

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
