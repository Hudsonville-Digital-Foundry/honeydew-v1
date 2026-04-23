# Homepage & Dashboard Redesign

**Date:** 2026-04-23
**Scope:** Landing page full redesign + dashboard visual consistency audit

---

## Overview

Honeydew is your home's living encyclopedia. It starts as a honey-do list — tasks, maintenance, schedules — and grows into a comprehensive record of the home itself. When you sell, Honeydew stays with the house, so the next owners pick up right where you left off.

This redesign replaces the Aether Mist design system with the **Kodama Grove** theme and aligns the visual design, messaging, and component architecture with this product identity.

---

## Theme

### Installation

```bash
bunx shadcn@latest add https://tweakcn.com/r/themes/kodama-grove.json
```

This replaces all CSS variables in `packages/ui/src/styles/globals.css`. The Aether Mist custom palette (`--color-aether-*`) and its associated utilities (`mesh-gradient`, `mesh-wash`, `glass-surface`, `whisper-lift`, etc.) are removed and replaced with Kodama Grove tokens.

### Typography

Kodama Grove specifies:
- `--font-sans: Merriweather, serif` — body copy, nav links, supporting text, card descriptions, UI labels
- `--font-serif: Source Serif 4, serif` — hero headlines, section display headings, the final CTA header
- `--font-mono: JetBrains Mono, monospace` — data values (dates, measurements, serial numbers)

Both web fonts must be loaded in `apps/web/src/app/layout.tsx` via `next/font/google`.

### Typography rules

- Source Serif 4 is for display only — hero headline, section headings, final CTA
- Merriweather handles everything else
- `font-semibold` is permitted for headlines (Kodama's warm palette handles weight without harshness — the no-bold rule was specific to Aether Mist)
- JetBrains Mono for any data/code in the dashboard (dates, measurements, serial numbers)

### Palette character

Kodama Grove is warm and earthy: sandy parchment backgrounds, warm brown text, muted sage greens as primary, earthy card surfaces. No glassmorphism. Warm solid card surfaces with earthy tinted shadows replace the previous glass + backdrop-blur treatment.

---

## Messaging

### Positioning

Honeydew is named after the "honey-do list" — the familiar list of home tasks — but is something larger: a living encyclopedia of the home that accumulates knowledge over time and stays with the house when the owner moves on.

Messaging must:
- Acknowledge the honey-do list (meet people where the name takes them)
- Expand to the encyclopedia concept (the depth behind the familiar surface)
- Land the handoff story (the genuine differentiator — it stays with the house)

### Copy anchors

| Placement | Copy |
|---|---|
| Hero headline | "Finally, a honey-do list worth keeping." |
| Hero subhead | Acknowledges tasks and maintenance, expands to the living record, ends on the handoff: "…and when you move on, it stays with the house." |
| Feature pillar 1 | **Do** — Your honey-do list, elevated. Tasks, schedules, reminders. |
| Feature pillar 2 | **Know** — Every repair, warranty, appliance, contractor. Your home's memory, growing over time. |
| Feature pillar 3 | **Stays** — When you move on, the record doesn't go with you — it stays with the house, ready for whoever comes next. |
| Product story arc | Do → Know → Stays (familiar → deeper → differentiator) |
| Final CTA header | "Get it Honey, Done." |
| CTA button | "Get started" |

The domain `honeydewdone.app` reinforces the "Get it Honey, Done." line — worth a subtle callout in the footer or meta.

---

## Landing Page

### Architecture

All marketing components live in `apps/web/src/components/marketing/`. The page file is `apps/web/src/app/(marketing)/page.tsx`. Page data stays in `apps/web/src/data/marketing.ts`.

### Section order

1. `MarketingNav`
2. `Hero`
3. `FeatureTriad`
4. `ProductStory` × 3
5. `HomeAccountSection`
6. `Pricing`
7. `FinalCta`
8. `MarketingFooter`

### Per-section design

#### MarketingNav
- **Drop** the floating glass pill (fixed, centered, `backdrop-blur`, `glass-surface`)
- **Replace with** a slim full-width top bar: `sticky top-0`, `bg-card`, `border-b border-border`
- Wordmark in Source Serif 4, nav links in Merriweather
- Same links: scroll anchors for features, story, pricing; sign-in link; CTA button

#### Hero
- Two-column split layout (responsive: stacks on mobile)
- **Left:** Source Serif 4 display headline, Merriweather subhead, CTA button
- **Right:** Warm editorial illustration — abstract layered shapes suggesting depth and record (parchment layers, warm ochre/sage palette). Not a device mockup with chrome.
- Background: warm ochre + sage radial gradient using Kodama accent/primary tokens
- No `mesh-gradient` utility, no glassmorphism
- Bespoke component — full rewrite of `hero.tsx`

#### FeatureTriad
- Three warm `Card` surfaces in a row (responsive: stacks on mobile)
- Each card: Lucide icon tinted in `text-primary`, semibold Merriweather heading, short description
- Content: Do / Know / Stays pillars (replaces current generic icons)
- Component structure reuse, content + styling full rewrite

#### ProductStory × 3
- Keep alternating left/right layout
- **Drop** glassmorphism on app panels — replace with warm `Card` surfaces
- **Replace** mint glow effects with amber + sage accent glows using Kodama tokens
- Story arc: Do (task management) → Know (the growing encyclopedia) → Stays (the handoff)
- Component structure reuse, content + styling full rewrite

#### HomeAccountSection
- Keep the orbital visual (home node center, member avatars on dashed ring — it's distinctive)
- Re-skin: earthy tones for ring, avatars, and center node using Kodama tokens
- Reframe copy around "the living home" rather than just multi-user access

#### Pricing
- Keep two-tier card structure
- Replace glass card surfaces with warm solid `Card` components
- Sage green (`primary`) highlight on recommended tier (replaces mint)
- Minimal reskin — structure stays

#### FinalCta
- Full-width section using a deeper Kodama background tone (`secondary` or a custom warm overlay)
- Source Serif 4 display header: **"Get it Honey, Done."**
- Merriweather supporting line beneath
- Single CTA button: "Get started"
- Bespoke rewrite

#### MarketingFooter
- 4-column layout stays
- Kodama tokens throughout, no Aether-specific classes
- Minimal reskin

---

## Dashboard

### Goal

Visual consistency with the Kodama Grove theme. Hand-rolled components that use Aether-specific tokens or styling patterns (glassmorphism, `aether-*` color classes) must be reworked or replaced with vanilla shadcn primitives so the theme applies correctly.

### New shadcn components to install

Run from `apps/web`:

```bash
bunx shadcn add card
```

`badge` is already installed in `packages/ui`. Components land in `packages/ui/src/components/` per `components.json` alias config.

### Component audit

| Component | Current state | Action |
|---|---|---|
| `Section` | Hand-rolled container with custom card styling | Replace with shadcn `Card` + `CardHeader` + `CardTitle` + `CardContent` |
| `MaintenanceRow` | Custom row, Aether color classes | Keep data logic, restyle to Kodama token classes |
| `TaskRow` | Custom row, Aether color classes | Keep data logic, restyle to Kodama token classes |
| `WarrantyRow` | Custom row, Aether status colors | Keep data logic, map status colors to Kodama tokens |
| `ActivityRow` | Custom row | Keep, restyle |
| `SyncIndicator` | `HomePulse` + text | Keep one `HomePulse` here (see below), wrap status text in shadcn `Badge` |
| `EmptyState` | `HomePulse` centered | Replace `HomePulse` with a static earthy icon; wrap in `Card` |
| Sidebar active states | `bg-aether-mint-soft` / `text-aether-forest-deep` | Swap to `bg-accent` / `text-accent-foreground` |
| BottomTabBar active states | Same Aether classes | Same swap |
| `mesh-wash` background | Aether-specific utility | Replace with a soft warm Kodama-tinted radial gradient inline or new utility |
| Status colors (overdue) | `text-aether-overdue`, `bg-aether-overdue-bg` | Map to `text-destructive` / `bg-destructive/10` |
| Status colors (due-soon) | `text-aether-due-soon`, `bg-aether-due-soon-bg` | Map to a warm Kodama warning tone (amber from accent range) |

### HomePulse — scope reduction

**Before:** Used throughout — nav, dashboard sections, pricing badge, home account section, list items, empty state.

**After:** **One instance only** — the `SyncIndicator` in the dashboard header. This is the only place where the animation carries semantic meaning (live connection to the home's Durable Object). All other uses are removed.

- `SyncIndicator`: pulsing when connected, static (or different visual state) when offline/error
- `EmptyState`: replace HomePulse with a static icon
- All marketing section uses: remove, replace with nothing or a static icon
- `home-pulse.tsx` stays in `packages/ui` but its usage is strictly limited

---

## What stays vs what changes

| Element | Action |
|---|---|
| Page structure and section order | Stays |
| Component file locations | Stays |
| Data layer (`marketing.ts`, hooks) | Stays |
| `globals.css` CSS variables | Full replacement (Kodama Grove) |
| Aether `--color-aether-*` variables | Removed |
| Custom utilities (mesh-gradient, glass-surface, etc.) | Removed |
| Font stack | Replaced (Merriweather + Source Serif 4 + JetBrains Mono) |
| Glassmorphism (glass-surface, backdrop-blur) | Removed throughout |
| HomePulse usage | Reduced to one instance |
| Marketing copy | Full rewrite (new messaging arc) |
| Hero visual (device mockup) | Replaced with warm editorial illustration |
| Nav treatment (floating glass pill) | Replaced with slim solid bar |
