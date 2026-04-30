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
