# Monetization: founder-priced beta with Polar

## Posture

Open beta with no free signup tier. Every signup goes through a 7-day full-access trial. After trial, no payment ⇒ revert to a Free tier (1 home, 1 member, 5 GB documents). Active subscription ⇒ Family tier (multi-home, multi-member, 50 GB documents, future home transfer).

First 50 paying customers lock in **founder pricing** for the lifetime of the subscription. Everyone else pays the standard rate.

## Pricing

| SKU | Price | Notes |
|---|---|---|
| Family Monthly | $5/mo | Standard |
| Family Annual | $55/yr | Standard, ~$4.58/mo (one month free vs monthly) |
| Founder Monthly | $3/mo | First 50 paid conversions, lifetime locked |
| Founder Annual | $33/yr | First 50 paid conversions, lifetime locked, ~$2.75/mo |

Founder cohort is gated by "first 50 paid conversions" — counted by `subscription.created` webhook, not trial starts. Once 50 founder-priced subs exist, the founder SKUs disappear from the upgrade page and `/v1/me/subscription/checkout` rejects requests for them.

## Provider

**Polar** via Better Auth's `@polar-sh/better-auth` plugin. Polar is merchant-of-record (handles VAT/sales tax globally), has built-in checkout/portal/webhook plumbing through the plugin, and avoids the Stripe Tax line item.

The plugin mounts under `/api/auth/polar/*` — checkout URLs, customer portal, webhook endpoint at `/api/auth/polar/webhooks`. We add it to the existing Better Auth config in `apps/api/src/auth.ts`.

## Subscription scope

**One subscription per organization (household).** The org owner pays. All members of the org get Family features as long as the org has an active sub. Adding members later does not change billing — flat per-household pricing, not per-seat.

When the org first exists (signup), `trialEndsAt` is set to `now + 7 days`. The trial runs until the user pays (sub becomes active) or the timer expires (revert to Free).

## Schema

New table `org_billing` keyed by `organizationId`:

```ts
export const orgBilling = sqliteTable("org_billing", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  // Polar identifiers
  polarCustomerId: text("polar_customer_id"),
  polarSubscriptionId: text("polar_subscription_id"),
  // Mirrored sub state for fast reads (source of truth = Polar webhooks)
  status: text("status", {
    enum: ["trialing", "active", "past_due", "canceled", "free"],
  })
    .notNull()
    .default("trialing"),
  plan: text("plan", {
    enum: ["family_monthly", "family_annual", "founder_monthly", "founder_annual"],
  }),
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
```

Status enum:
- `trialing` — within 7-day trial window, no sub yet (effective tier = Family for entitlements)
- `active` — paid sub, current
- `past_due` — payment failed, grace window per Polar's retry schedule (effective tier = Family during grace, then `canceled`)
- `canceled` — sub ended, no longer paying (effective tier = Free)
- `free` — trial expired without conversion (effective tier = Free)

A row is created with status=`trialing` whenever a new organization is created (extend `apps/api/src/routes/homes.ts` create-org path).

## Founder counter

Single SQL query at checkout-time: `SELECT count(*) FROM org_billing WHERE is_founder = 1 AND status IN ('trialing','active','past_due')`. If `>= 50`, the founder SKUs are not offered. The check is on every checkout request (race-safe enough for a 50-spot cohort — at most one extra slot if two checkouts complete in the same millisecond).

`isFounder` is set on the org_billing row at the moment of `subscription.created` webhook for one of the founder SKUs. Once set, it stays true forever even if the user later changes plans (lifetime lock honored on plan changes within the founder family).

## Entitlements

Computed from `org_billing.status` for the active org:

| Limit | Family (trialing/active/past_due) | Free (canceled/free) |
|---|---|---|
| Homes | **2** (see [household spec](./2026-04-29-household-management-design.md)) | 1 |
| Members | unlimited | 1 (owner only) |
| Document storage | 50 GB | 5 GB |
| Home transfer | yes (post-launch feature) | no |

> **3+ homes** require a future **Pro tier** with per-home pricing and bulk discounts (landlords/property managers/apartments). This resolves the "Multi-home pricing" open question below.

Enforcement points:
- `POST /v1/homes` — count existing homes for org, reject 402 if Free + ≥1.
- `POST /api/auth/organization/invite-member` (Better Auth) — pre-hook checks count, rejects if Free.
- `POST /v1/homes/:homeId/documents` (upload) — sums storage, rejects if Free + total + new file > 5 GB.

402-status responses include `{ error: { code: "FREE_TIER_LIMIT", limit: "homes" } }` so the frontend can show "upgrade to add another home" inline.

**Existing-data behavior at downgrade:** if an org has 2 homes when its trial expires, both stay readable. New home creation is blocked. No data deletion. Same for members and document storage. A persistent banner explains: "You have N homes — Free supports 1. Upgrade to add more."

## Trial expiry

When `trialEndsAt < now` and `status = 'trialing'`, a webhook-driven cron flips the row to `status = 'free'`. Practically:

- Better Auth's session middleware does NOT block app access — read access stays open.
- Entitlement checks above naturally start rejecting writes that exceed Free limits.
- `apps/notifications` cron (already runs weekly) gets a new daily job: scan `org_billing` for `status='trialing' AND trialEndsAt < now`, flip them to `free`, send the trial-ended email.

**Email cadence:** just the cliff. One email when trial flips. No earlier warnings. Cleanest signal — if the user wants to upgrade they see the in-app banner and ¬-found-yet entitlement rejections during the week.

## Frontend

### `/upgrade` page (`apps/web/src/app/(app)/upgrade/page.tsx`, new)

Two cards: Family Monthly, Family Annual. Founder pricing replaces the standard price when the cohort still has slots available (server returns `founderSpotsAvailable: number` to drive the badge). CTA hits `POST /v1/me/subscription/checkout` with the chosen plan, redirects to the Polar checkout URL.

Returns from Polar with `?success=true` ⇒ show "you're all set, welcome to Honeydew" then redirect to `/dashboard`.

### Settings → Billing section (`apps/web/src/app/(app)/settings/_components/billing-section.tsx`, new)

Shows current plan, status, next renewal, founder badge if applicable. "Manage subscription" button hits `POST /v1/me/subscription/portal` and opens the Polar customer portal in a new tab (cancel, change plan, update card all live there).

### Trial banner

Persistent header banner on `/dashboard` and at the top of `(app)` layout when `status = 'trialing'`: "Trial ends in N days. [Upgrade now] to keep adding members and homes." Switches to red and "Trial ended — upgrade to add more" when status flips to `free`.

### Pricing page (marketing)

Update `apps/web/src/data/marketing.ts` and `apps/web/src/components/marketing/pricing.tsx`:

- Tier 1: Family Monthly $5/mo
- Tier 2: Family Annual $55/yr (one month free)
- Founder badge above both: "First 50 customers — lifetime $3/mo or $33/yr. X spots left."

Remove the existing "Honeydew Free $0" tier copy entirely — Free is the post-trial fallback, not a marketed tier.

## API surface

New endpoints under `apps/api/src/routes/billing.ts`:

| Method | Path | Returns |
|---|---|---|
| GET | `/v1/me/subscription` | `{ status, plan, isFounder, trialEndsAt, currentPeriodEndsAt, cancelAtPeriodEnd, founderSpotsAvailable }` |
| POST | `/v1/me/subscription/checkout` | `{ url }` — Polar checkout URL for the selected plan |
| POST | `/v1/me/subscription/portal` | `{ url }` — Polar customer portal URL |

Polar webhooks land at `/api/auth/polar/webhooks` (handled by the plugin); we register handlers for:
- `onSubscriptionCreated` — set status, plan, currentPeriodEndsAt, set isFounder if founder SKU
- `onSubscriptionUpdated` — update status, plan, currentPeriodEndsAt, cancelAtPeriodEnd
- `onSubscriptionCanceled` — status = canceled
- `onCustomerStateChanged` — sync polarCustomerId

## Decomposition into PRs

This is a multi-week thread, not one merge. Order matters because later PRs depend on the schema and webhooks landing first.

1. **#NEW: Polar foundation** — schema, env vars, Better Auth Polar plugin wiring, webhook endpoint accepting test events, no UI. Creates `org_billing` row on org creation. *(merge with no user impact — pure plumbing)*
2. **#NEW: Subscription state read API + trial banner** — `GET /v1/me/subscription`, banner component on `(app)` layout. No checkout yet. *(visible: trial countdown banner)*
3. **#NEW: Checkout + /upgrade page** — `POST /checkout`, `/upgrade` page with Polar checkout link, founder counter logic. *(takes payments — first revenue moment)*
4. **#NEW: Free tier entitlement enforcement** — limits on home/member/document creation. Trial-expiry cron that flips `trialing → free`. Trial-ended email. *(behavior change for trial-expired users)*
5. **#NEW: Billing portal + plan management** — Settings billing section, `POST /portal`, webhook handlers for plan changes/cancellation. *(self-service)*
6. **#NEW: Marketing pricing page update** — drop Free tier from marketing, add founder badge with live counter. *(public copy change)*

PR 1 is shippable on day 1 with no user-visible change. PR 3 starts charging cards. PR 4 starts blocking writes. Each is independently revert-able.

## Open questions / out-of-scope (post-launch)

- **Existing user grandfathering** — if there are real users on the production DB before PR 1 ships, decide whether their orgs get a longer trial or are auto-set to founder. The user only has one home in prod (their own) so this is trivial.
- **Multi-home pricing** — a power user with 3 homes pays the same $5/mo as a single-home user. Revisit if a "manager" tier emerges.
- **Annual price-change at expiry** — when a founder annual hits year 2, does the lifetime-lock honor $33 or step up to $55? Decision: honor $33 forever (per "lifetime price-lock"). Implementation: webhook check on `subscription.updated` — if `isFounder && plan in (founder_*)`, do not auto-upgrade plan.
- **Refunds** — handled in the Polar dashboard manually. No in-app refund flow.
- **Tax invoices** — Polar handles VAT/sales tax invoicing as merchant of record.
- **Comp / partner / press codes** — Polar supports discount codes; defer until needed.

## Non-goals

- Per-seat pricing or seat-add-on billing.
- Self-service downgrade between annual and monthly mid-period (Polar portal handles).
- Multi-currency display (Polar localizes automatically).
- Dunning emails beyond what Polar sends — they handle past_due retries.
