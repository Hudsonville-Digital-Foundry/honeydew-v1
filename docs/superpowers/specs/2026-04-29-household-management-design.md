# Household management page + plan visibility

## Context

The 2026-04-29 monetization spec ships subscriptions per-organization (household). PRs #92–#94 are merged: schema, trial-banner read API, checkout. PRs 4–6 (entitlement enforcement, billing portal, marketing pricing update) are still pending.

Two information-architecture problems surfaced once billing was actually wired up:

1. **`/settings` mixes home-scoped and org-scoped concerns.** Rooms and home address sit next to a Members section that operates on the org. The page header says "Home" but half the content isn't.
2. **There's no surface for the household itself.** Members, billing, and usage all want to live somewhere, and the org/household is the natural owner.

This spec adds a top-level `/household` page parallel to `/profile`, moves member management there, folds the planned billing surface into it, and surfaces the active household's plan in the user menu. It also corrects the Family/Founder home cap from "unlimited" to **2**, and documents per-home pricing as a future Pro tier.

## Scope

**In scope:**
- New `/household` route and page
- Move `MembersSection` from `/settings` → `/household`
- Add Plan and Usage sections to `/household`
- Add household name (org name) editor
- Plan pill in the user menu (current household's plan name only)
- Trial countdown lives on the household page, not the pill
- Update Family/Founder entitlement: 2 homes max (was unlimited)
- Extend `GET /v1/me/subscription` with usage counts so the household page renders in one round trip

**Out of scope (future):**
- Pro tier with per-home pricing and bulk discounts
- Transferring a home between households
- Marketing pricing page update — handled in the existing monetization spec PR 6, which will incorporate the 2-home cap when shipped
- API/MCP tier gating — see "Future: API/MCP tiering" below

## Routes

```
/profile              user-scoped (existing)
/household            org-scoped (NEW)
/settings             home-scoped (rooms, address, report links, notifications link)
/upgrade              existing
```

`/household` resolves the active organization via the same active-home → organization lookup the rest of the app uses. If the user has no active org (shouldn't happen post-signup), redirect to `/select-home`.

## `/household` page layout

Single page, sections top-to-bottom:

### 1. Plan
- Tier name (Free / Family / Founder)
- Status (Trialing N days left / Active / Past due / Canceled / Free)
- Founder badge if `isFounder = true`
- Renewal date if `currentPeriodEndsAt` set
- "Cancels at period end" notice if `cancelAtPeriodEnd = true`
- CTA:
  - `trialing` or `free` → "Upgrade" → `/upgrade`
  - `active` / `past_due` / `canceled` → "Manage subscription" → `POST /v1/me/subscription/portal` → opens Polar portal in new tab

### 2. Usage
Three rows. Each shows `used / limit` with a thin progress bar; rows at the limit get a muted "Upgrade to add more" inline link (only when on Free, since Family at 2 homes has no current upgrade path):

| Row | Display | Source |
|---|---|---|
| Homes | `1 of 1` (Free), `2 of 2` (Family) | count of `homes` for org |
| Members | `1 of 1` (Free), `3` (Family — no cap shown) | count of `member` rows for org + pending `invitation` rows |
| Document storage | `1.2 GB of 5 GB` (Free), `1.2 GB of 50 GB` (Family) | sum of `documents.sizeBytes` for org's homes |

Family/Founder member row hides the limit entirely (`unlimited` reads as noise; just show the count).

### 3. Members
The existing `MembersSection` component, lifted from `/settings/_components/members-section.tsx` to `/household/_components/members-section.tsx`. No behavior change. Keep all existing org-plugin calls (`getFullOrganization`, `inviteMember`, `cancelInvitation`).

### 4. Household name
Inline editable text field. Submits to Better Auth `organization.update({ data: { name } })`. Updates the active org's display name in the user menu and home switcher on success.

## `/settings` cleanup

Remove `MembersSection` import and render. Update the `PageHeader` to better reflect the actual content (still home-scoped: home name/address, rooms, report links). The `#members` anchor link is dead; grep for callers and update to `/household#members`.

## User menu — plan pill

Add a single line under the email row in the dropdown trigger:

```
┌──────────────────────────────────┐
│ ●  Michael McNees               │
│    mcnees.michael@gmail.com     │
│    [Family]                      │  ← new
└──────────────────────────────────┘
```

Pill styling by status:

| Status | Label | Style |
|---|---|---|
| `trialing` | "Trial" | muted bg, foreground text |
| `active` | plan name ("Family" or "Founder") | primary bg |
| `past_due` | "Past due" | destructive bg |
| `canceled` | "Free" | muted bg |
| `free` | "Free" | muted bg |

The pill is **not** a link — clicking the user menu trigger opens the dropdown as today. A new "Household" item lives in the dropdown menu items, between Profile and Settings:

```
Profile
Household       ← new, links to /household
Settings
─────────
Sign out
```

Trial countdown does **not** appear in the pill. The existing trial banner (already on `(app)` layout from PR #93) keeps showing the countdown app-wide; the household page also surfaces it precisely.

## API changes

### Extend `GET /v1/me/subscription`

Add fields to the existing response. No new endpoints — usage and plan are always rendered together on `/household`, so coupling them avoids an N+1.

```ts
{
  // existing
  status: "trialing" | "active" | "past_due" | "canceled" | "free",
  plan: "family_monthly" | "family_annual" | "founder_monthly" | "founder_annual" | null,
  isFounder: boolean,
  trialEndsAt: number,                  // unix ms
  currentPeriodEndsAt: number | null,
  cancelAtPeriodEnd: boolean,
  founderSpotsAvailable: number,

  // new
  usage: {
    homes: { used: number, limit: number | null },     // limit null = unlimited (n/a today, future-proof)
    members: { used: number, limit: number | null },   // pending invites included in `used`
    storage: { usedBytes: number, limitBytes: number },
  },
  effectiveTier: "free" | "family" | "founder",        // derived; what entitlement code uses
}
```

`effectiveTier` mapping:
- `status in ('trialing', 'active', 'past_due')` AND `isFounder = true` → `founder`
- `status in ('trialing', 'active', 'past_due')` → `family`
- otherwise → `free`

### Entitlement update — `POST /v1/homes`

Existing spec rejects when Free + `homes >= 1`. Update to also reject when `family|founder` + `homes >= 2`:

```ts
const limit = effectiveTier === "free" ? 1 : 2;
if (currentHomeCount >= limit) {
  return c.json({
    error: { code: "PLAN_HOME_LIMIT", limit, tier: effectiveTier }
  }, 402);
}
```

Frontend handles `PLAN_HOME_LIMIT` with a tier-aware message:
- Free: "Free supports 1 home. Upgrade to Family to add another."
- Family/Founder: "Family supports 2 homes. Pro tier with multi-home pricing is coming."

This update folds into the existing monetization spec PR 4 (entitlements) — no separate plumbing PR needed for the limit change itself.

## Spec corrections

The 2026-04-29 monetization spec entitlements table needs to change:

| Limit | Family (was) | Family (now) |
|---|---|---|
| Homes | unlimited | **2** |
| Members | unlimited | unlimited |
| Document storage | 50 GB | 50 GB |

Update the table in `2026-04-29-monetization-design.md` and the "Open questions" section — the "Multi-home pricing" question is now resolved as: Family caps at 2; Pro tier (TBD) handles 3+ with per-home pricing and bulk discounts.

## Implementation order

Two PRs, both small:

**PR A — `/household` page + user-menu pill (UI-only, reads existing API)**
- New route, new components, lift `MembersSection`
- Add household name editor
- Add `Household` link + plan pill to user menu
- Strip `MembersSection` from `/settings`
- Reads `GET /v1/me/subscription` as-is initially; usage rows render `—` until PR B lands
- Shippable on day one with no backend changes

**PR B — Usage payload + 2-home Family cap**
- Extend `GET /v1/me/subscription` with `usage` and `effectiveTier`
- Update `POST /v1/homes` to enforce 2-home cap for Family/Founder
- Wire usage rows on `/household`
- Add `PLAN_HOME_LIMIT` error code handling on the home-creation flow

PR B touches the same code as the still-unmerged monetization spec PR 4 (entitlement enforcement). If PR 4 hasn't shipped by the time we get here, fold PR B into PR 4 rather than land it standalone — they're the same surface area.

## Future: API/MCP tiering (post-launch decision)

We considered gating API access and the MCP server behind paid tiers. Rejected for launch. Reasoning kept here so we don't relitigate it next quarter:

- **MCP is a consumer feature** — the canonical use case is "connect Honeydew to Claude.ai and ask about my dishwasher." Gating it contradicts the "binder belongs to you" positioning.
- **MCP is a real differentiator** — most home apps don't have one. Free MCP is a moat in beta.
- **Pre-launch sample is too small** to design pricing tiers around hypothetical abuse.
- **Adding gates later is easier than removing them.**

Revisit after **90 days of post-launch usage data**. The likely shape if we do gate:
- Free: 1 personal API key + MCP connector, modest rate limits (~1k req/day)
- Paid: higher limits, multiple named API keys
- Webhooks (when built): paid only — they cost money to deliver and signal "I'm building on top"

Track this as a follow-up item, not a code TODO.

## Non-goals

- Per-seat member pricing
- Showing plan badges on individual home rows in the home switcher (the home isn't the billing unit; this would be misleading)
- Granular permissions per member (Better Auth org plugin's roles are sufficient)
- In-app refund flow (Polar dashboard handles)
