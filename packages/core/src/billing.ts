export const BILLING_PLAN_SLUGS = [
  "family_monthly",
  "family_annual",
  "founder_monthly",
  "founder_annual",
] as const;

export type BillingPlanSlug = (typeof BILLING_PLAN_SLUGS)[number];

export const POLAR_PRODUCT_ENV_KEYS = {
  family_monthly: "POLAR_PRODUCT_FAMILY_MONTHLY",
  family_annual: "POLAR_PRODUCT_FAMILY_ANNUAL",
  founder_monthly: "POLAR_PRODUCT_FOUNDER_MONTHLY",
  founder_annual: "POLAR_PRODUCT_FOUNDER_ANNUAL",
} as const satisfies Record<BillingPlanSlug, string>;

export type PolarProductEnvKey = (typeof POLAR_PRODUCT_ENV_KEYS)[BillingPlanSlug];

export function isFounderPlan(plan: BillingPlanSlug): boolean {
  return plan === "founder_monthly" || plan === "founder_annual";
}

/** Values stored on `org_billing.status` (Drizzle / SQLite). */
export type OrgBillingStatus = "trialing" | "active" | "past_due" | "canceled" | "free";

export type SubscriptionTier = "free" | "family" | "founder";

/**
 * Effective product tier for entitlements: Family during trial/active/past_due;
 * Free after cancel or trial expiry; Founder is still Family limits with pricing lock.
 */
export function deriveSubscriptionTier(
  status: OrgBillingStatus,
  isFounder: boolean,
): SubscriptionTier {
  const paidLike = status === "trialing" || status === "active" || status === "past_due";
  if (!paidLike) return "free";
  return isFounder ? "founder" : "family";
}

/** Max homes per org for each effective tier (see monetization spec). */
export const ORG_HOME_CAP: Record<SubscriptionTier, number> = {
  free: 1,
  family: 2,
  founder: 2,
};

/** Total document bytes allowed across all homes in the org. */
export const ORG_STORAGE_LIMIT_BYTES: Record<SubscriptionTier, number> = {
  free: 5 * 1024 * 1024 * 1024,
  family: 50 * 1024 * 1024 * 1024,
  founder: 50 * 1024 * 1024 * 1024,
};

/**
 * Map Polar subscription.status strings onto our `org_billing.status` enum.
 * Returns null when we should not overwrite status from this event alone.
 */
export function mapPolarSubscriptionStatus(
  polarStatus: string | undefined,
): OrgBillingStatus | null {
  if (!polarStatus) return null;
  const s = polarStatus.toLowerCase().replace(/-/g, "_");
  if (s === "active") return "active";
  if (s === "canceled" || s === "cancelled") return "canceled";
  if (s === "past_due" || s === "unpaid") return "past_due";
  if (s === "trialing") return "trialing";
  return null;
}
