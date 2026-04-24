# Design Facelift Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Claude Design handoff for Honeydew's landing page and dashboard. Full visual rebuild matching `/tmp/honeydew-design/extracted/honeydew/project/` (Honeydew.html + src/landing.jsx + src/dashboard.jsx + src/primitives.jsx).

**Architecture:** The Kodama Grove theme tokens, Kodama shadow language, `--radius: 0.425rem`, Merriweather + Source Serif 4 + JetBrains Mono fonts, and a `.home-pulse` class are already wired in `packages/ui/src/styles/globals.css`. Material Symbols Outlined font is already loaded in the marketing layout. This plan is a pure React/Tailwind rebuild of existing files — no new infrastructure, no new deps.

**Tech Stack:** Next.js 15 App Router, React 19, Tailwind 4 via `@theme inline`, Material Symbols Outlined, `@honeydew/ui`, React Query v5 for dashboard data.

**User-chosen scope for this pass:**
- Landing page — full rebuild (static marketing content)
- Dashboard — facelift with real data where wired, placeholders where aspirational
- App shell — sidebar IA shift (NEW — affects every `(app)` page's layout chrome)
- Home Pulse score: placeholder only (real computation is a future spec)
- Weather: omit (roadmap item)
- Projects management: skipped, mock card for aspirational teaser
- Mobile/transfer copy: "Coming soon" / "On the roadmap"

---

## File Map

### Marketing (landing)
| File | Change |
|------|--------|
| `apps/web/src/app/(marketing)/page.tsx` | Replace composition: new section order matching design |
| `apps/web/src/components/marketing/wordmark.tsx` | Create — honeydew wordmark with slice mark inside 'o' |
| `apps/web/src/components/marketing/marketing-nav.tsx` | Rewrite — Wordmark, nav links, "Early access" badge, Start CTA |
| `apps/web/src/components/marketing/hero.tsx` | Rewrite — two-column with interactive mini-dashboard right |
| `apps/web/src/components/marketing/hero-product-stack.tsx` | Create — the interactive product preview (task toggle, floating cards) |
| `apps/web/src/components/marketing/feature-triad.tsx` | Rewrite — 3 cards with real-looking rows |
| `apps/web/src/components/marketing/entity-linking.tsx` | Create — three-column linking showcase with SVG graph |
| `apps/web/src/components/marketing/home-account-section.tsx` | Rewrite — interactive homes switcher + transfer pill |
| `apps/web/src/components/marketing/knowledge-tease.tsx` | Create — split card with KB markdown preview |
| `apps/web/src/components/marketing/pricing.tsx` | Rewrite — Free (outline card) + Premium (lifted, coming soon, waitlist) |
| `apps/web/src/components/marketing/final-cta.tsx` | Rewrite — "Give your house a memory" |
| `apps/web/src/components/marketing/marketing-footer.tsx` | Rewrite — Product/Company/Legal columns, version marker |
| `apps/web/src/components/marketing/product-story.tsx` | Delete — replaced by entity-linking |
| `apps/web/src/components/marketing/material-icon.tsx` | Keep if used; if not, swap to `<span class="msym">` directly |
| `apps/web/src/app/(marketing)/marketing.css` | Add — topo grid background, grain, link-line, honey-mark, tick-draw animation |

### App shell + dashboard
| File | Change |
|------|--------|
| `apps/web/src/app/(app)/layout.tsx` | Modify — render `<AppShell>` with new sidebar |
| `apps/web/src/app/(app)/_components/app-shell.tsx` | Rewrite — sidebar + topbar + content wrapper |
| `apps/web/src/app/(app)/_components/app-sidebar.tsx` | Create — left sidebar (Wordmark, home switcher, nav, settings, Premium teaser) |
| `apps/web/src/app/(app)/_components/app-topbar.tsx` | Create — breadcrumb/heading, search, notifications, avatar, New button |
| `apps/web/src/components/app-nav.tsx` | Delete — replaced by app-sidebar |
| `apps/web/src/app/(app)/dashboard/page.tsx` | Rewrite — new dashboard layout with real data where wired |
| `apps/web/src/app/(app)/dashboard/_components/top-strip.tsx` | Create — Pulse placeholder + Today seasonal greeting |
| `apps/web/src/app/(app)/dashboard/_components/work-columns.tsx` | Create — Open work (tasks) + Maintenance schedule |
| `apps/web/src/app/(app)/dashboard/_components/projects-card.tsx` | Create — single mock project + "Coming soon" label |
| `apps/web/src/app/(app)/dashboard/_components/contractors-card.tsx` | Create — real contractors list (rolodex) |
| `apps/web/src/app/(app)/dashboard/_components/warranty-runway.tsx` | Create — horizontal warranty timeline |
| `apps/web/src/app/(app)/dashboard/_components/activity-stream.tsx` | Create — recent activity derived from tasks + completions |
| `apps/web/src/app/(app)/dashboard/_components/quick-capture.tsx` | Create — grid with "Coming soon" state |
| `apps/web/src/app/(app)/dashboard/_components/transfer-teaser.tsx` | Create — Premium waitlist CTA |

### Shared primitives
| File | Change |
|------|--------|
| `apps/web/src/components/msym.tsx` | Create — Material Symbols wrapper component (or direct span approach) |
| `apps/web/src/components/kodama-card.tsx` | Create — lifted/flat variants of the signature offset paper card |
| `apps/web/src/components/item-row.tsx` | Create — shared task-like row (HollowCheck, PriorityDot, title, right meta) |
| `apps/web/src/components/hollow-check.tsx` | Create — circle checkbox with tick-draw animation |
| `apps/web/src/components/priority-dot.tsx` | Create — priority indicator dot (low/medium/high/urgent) |
| `apps/web/src/components/eyebrow.tsx` | Create — section eyebrow with horizontal lines |
| `apps/web/src/components/tag.tsx` | Create — pill/chip with tone variants |

---

## Conventions

- All CSS-in-Tailwind. Don't reinvent the kodama-card box-shadow classes — use the design's direct Tailwind utility chain `shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.15)]` or add named utilities in `globals.css` if many files need them.
- Material Symbols rendered via a single `<MSym name="build_circle" size={14} />` component wrapping `<span class="msym">` with `font-variation-settings` inline. This is cleaner than `<material-icon>` across JSX.
- Keep `@honeydew/ui` primitives (`cn`, existing `Button`) where the design's buttons match. Don't create a second `Button` — the design's pill style can be achieved via variants on the existing one. Same for `Card`, `Tag`, etc. if they exist.
- New web components go under `apps/web/src/components/` (shared) or `apps/web/src/app/(marketing)/_components/` (page-local) or `apps/web/src/app/(app)/_components/` (app-local).
- The design's JSX is the source of truth for copy, spacing, class combinations. Translate literally unless there's a reason to diverge.

---

## Task 1: Shared primitives

**Files:**
- Create: `apps/web/src/components/msym.tsx`, `kodama-card.tsx`, `item-row.tsx`, `hollow-check.tsx`, `priority-dot.tsx`, `eyebrow.tsx`, `tag.tsx`, `wordmark.tsx`
- Modify: `packages/ui/src/styles/globals.css` (add `.grain`, `.topo`, `.honey-mark`, `.link-line`, `.link-line-solid`, `.spark`, `.tick-draw` / `tickDraw` keyframe)

Use the design's `src/primitives.jsx` as the source of truth, but adapt to TSX + existing tokens.

- [ ] **Step 1: Add CSS utilities to globals.css**

  Append below the existing `.home-pulse` block:

  ```css
  /* Paper grain texture */
  .grain {
    background-image: radial-gradient(oklch(0.42 0.03 59 / 0.035) 1px, transparent 1px);
    background-size: 3px 3px;
  }

  /* Topographic grid — hero + section backgrounds */
  .topo {
    background-image:
      linear-gradient(oklch(0.6657 0.1050 118.9078 / 0.05) 1px, transparent 1px),
      linear-gradient(90deg, oklch(0.6657 0.1050 118.9078 / 0.04) 1px, transparent 1px);
    background-size: 48px 48px, 48px 48px;
  }

  /* Honeydew slice mark — the dot inside the 'o' */
  .honey-mark {
    background: radial-gradient(
      circle at 30% 30%,
      oklch(0.9225 0.0169 88.0027),
      oklch(0.8361 0.0713 90.3269) 60%,
      oklch(0.7350 0.0564 130.8494 / 0.3)
    );
  }

  /* Dashed relationship line (entity-linking section) */
  .link-line {
    stroke: oklch(0.6657 0.1050 118.9078);
    stroke-width: 1.25;
    stroke-dasharray: 3 4;
    fill: none;
    opacity: 0.55;
  }
  .link-line-solid {
    stroke: oklch(0.6657 0.1050 118.9078);
    stroke-width: 1.25;
    fill: none;
    opacity: 0.55;
  }

  /* Sparkline stroke */
  .spark {
    stroke: oklch(0.6657 0.1050 118.9078);
    stroke-width: 1.5;
    fill: none;
  }

  /* Check animation */
  @keyframes tickDraw {
    from { stroke-dashoffset: 24; }
    to { stroke-dashoffset: 0; }
  }
  .tick-draw {
    stroke-dasharray: 24;
    animation: tickDraw 0.4s ease-out forwards;
  }

  /* Material Symbols Outlined base */
  .msym {
    font-family: "Material Symbols Outlined";
    font-weight: normal;
    font-style: normal;
    display: inline-block;
    line-height: 1;
    letter-spacing: normal;
    text-transform: none;
    white-space: nowrap;
    direction: ltr;
    font-feature-settings: "liga";
    -webkit-font-smoothing: antialiased;
    vertical-align: middle;
  }
  ```

  Also: modify `apps/web/src/app/(app)/layout.tsx` to include the Material Symbols link if the app shell uses it (marketing layout already has it).

- [ ] **Step 2: Create `apps/web/src/components/msym.tsx`**

  ```tsx
  type Props = {
    name: string;
    className?: string;
    size?: number;
    fill?: 0 | 1;
    weight?: number;
  };

  export function MSym({ name, className = "", size = 20, fill = 0, weight = 300 }: Props) {
    return (
      <span
        aria-hidden
        className={`msym ${className}`}
        style={{
          fontSize: size,
          fontVariationSettings: `'FILL' ${fill}, 'wght' ${weight}, 'GRAD' 0, 'opsz' 24`,
        }}
      >
        {name}
      </span>
    );
  }
  ```

- [ ] **Step 3: Create `apps/web/src/components/wordmark.tsx`**

  ```tsx
  import { cn } from "@honeydew/ui";

  type Props = { size?: "sm" | "md" | "lg"; className?: string };

  export function Wordmark({ size = "md", className = "" }: Props) {
    const sizes = { sm: "text-base", md: "text-lg", lg: "text-2xl" };
    return (
      <span
        className={cn(
          "font-serif font-medium tracking-tight text-foreground inline-flex items-center",
          sizes[size],
          className,
        )}
      >
        <span>h</span>
        <span
          className="honey-mark inline-block rounded-full align-middle mx-[1px]"
          style={{
            width: "0.62em",
            height: "0.62em",
            boxShadow:
              "inset 1px 1px 0 oklch(0.98 0.01 88), 1px 1px 0 hsl(88 22% 35% / 0.18)",
          }}
        />
        <span>neydew</span>
      </span>
    );
  }
  ```

  Note: our theme defines `--font-sans: var(--font-merriweather)` and `--font-serif: var(--font-source-serif)`, so use `font-serif` for the display/Source Serif styling and `font-sans` for body Merriweather. The design's `.font-display` class maps to `font-serif` in our Tailwind.

- [ ] **Step 4: Create `apps/web/src/components/kodama-card.tsx`**

  ```tsx
  import { cn } from "@honeydew/ui";

  type Variant = "default" | "lifted" | "flat";

  const base =
    "bg-card border border-border/35 rounded-md";
  const shadows: Record<Variant, string> = {
    default:
      "shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.15),3px_2px_4px_-1px_hsl(88_22%_35%_/_0.15)]",
    lifted:
      "shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.15),3px_4px_6px_-1px_hsl(88_22%_35%_/_0.15)]",
    flat:
      "shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)]",
  };

  export function KodamaCard({
    children,
    className,
    variant = "default",
    as: Tag = "div",
    ...rest
  }: {
    children?: React.ReactNode;
    className?: string;
    variant?: Variant;
    as?: React.ElementType;
  } & React.HTMLAttributes<HTMLElement>) {
    return (
      <Tag className={cn(base, shadows[variant], className)} {...rest}>
        {children}
      </Tag>
    );
  }
  ```

- [ ] **Step 5: Create `apps/web/src/components/hollow-check.tsx`**

  Port of the design's `HollowCheck` primitive. TSX equivalent:

  ```tsx
  type Tone = "muted" | "overdue" | "done";

  type Props = {
    checked: boolean;
    onClick?: () => void;
    tone?: Exclude<Tone, "done">;
    size?: number;
  };

  export function HollowCheck({ checked, onClick, tone = "muted", size = 16 }: Props) {
    const toneClasses: Record<Tone, string> = {
      muted: "text-muted-foreground hover:text-primary",
      overdue: "text-destructive hover:text-primary",
      done: "text-primary",
    };
    return (
      <button
        type="button"
        onClick={onClick}
        className={`shrink-0 transition-colors ${toneClasses[checked ? "done" : tone]}`}
        aria-pressed={checked}
      >
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
          <circle cx="8" cy="8" r="6.5" />
          {checked && (
            <polyline
              points="4.5,8.3 7,10.7 11.5,5.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="tick-draw"
            />
          )}
        </svg>
      </button>
    );
  }
  ```

- [ ] **Step 6: Create `apps/web/src/components/priority-dot.tsx`**

  ```tsx
  type Priority = "low" | "medium" | "high" | "urgent";

  const spec: Record<Priority, { size: number; cls: string }> = {
    low: { size: 6, cls: "bg-muted-foreground/50" },
    medium: { size: 7, cls: "bg-warning" },
    high: { size: 7, cls: "bg-destructive" },
    urgent: { size: 9, cls: "bg-destructive" },
  };

  export function PriorityDot({ priority = "medium" }: { priority?: Priority }) {
    const s = spec[priority];
    return (
      <span
        className={`shrink-0 rounded-full ${s.cls}`}
        style={{ width: s.size, height: s.size }}
        title={`${priority} priority`}
      />
    );
  }
  ```

- [ ] **Step 7: Create `apps/web/src/components/item-row.tsx`**

  ```tsx
  import { HollowCheck } from "./hollow-check";
  import { PriorityDot } from "./priority-dot";

  type Props = {
    checked?: boolean;
    onToggle?: () => void;
    title: string;
    right?: React.ReactNode;
    priority?: "low" | "medium" | "high" | "urgent";
    tone?: "muted" | "overdue";
    leading?: React.ReactNode;
  };

  export function ItemRow({ checked, onToggle, title, right, priority, tone = "muted", leading }: Props) {
    return (
      <div className="flex items-center gap-3 py-3 first:pt-4 last:pb-4">
        {onToggle ? <HollowCheck checked={Boolean(checked)} onClick={onToggle} tone={tone} /> : leading}
        {priority && <PriorityDot priority={priority} />}
        <span
          className={`min-w-0 flex-1 truncate text-sm ${
            checked
              ? "text-muted-foreground line-through decoration-muted-foreground/40"
              : "text-foreground"
          }`}
        >
          {title}
        </span>
        {right && (
          <span
            className={`shrink-0 text-xs font-light ${
              tone === "overdue" ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {right}
          </span>
        )}
      </div>
    );
  }
  ```

- [ ] **Step 8: Create `apps/web/src/components/eyebrow.tsx` and `tag.tsx`**

  `eyebrow.tsx`:

  ```tsx
  export function Eyebrow({ children }: { children: React.ReactNode }) {
    return (
      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-muted-foreground">
        <span className="h-px w-6 bg-border/60" />
        <span>{children}</span>
        <span className="h-px w-6 bg-border/60" />
      </div>
    );
  }
  ```

  `tag.tsx` (design's `Tag` pill — namespace as `DesignTag` if it collides with existing `Tag`):

  ```tsx
  import { cn } from "@honeydew/ui";

  type Tone = "muted" | "primary" | "warning" | "destructive" | "outline";

  const tones: Record<Tone, string> = {
    muted: "bg-muted text-muted-foreground border-border/30",
    primary: "bg-primary/15 text-primary border-primary/20",
    warning: "bg-warning/20 text-warning-foreground border-warning/30",
    destructive: "bg-destructive/15 text-destructive border-destructive/25",
    outline: "bg-transparent text-muted-foreground border-border/50",
  };

  export function DesignTag({
    children,
    tone = "muted",
    className,
  }: {
    children: React.ReactNode;
    tone?: Tone;
    className?: string;
  }) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-mono tracking-tight",
          tones[tone],
          className,
        )}
      >
        {children}
      </span>
    );
  }
  ```

  (Use `DesignTag` import alias if `@honeydew/ui` already exports a `Tag`.)

- [ ] **Step 9: Typecheck + commit**

  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun --filter=@honeydew/web typecheck && bun --filter=@honeydew/ui lint
  git add apps/web/src/components/ packages/ui/src/styles/globals.css
  git commit -m "feat(web): shared design primitives (KodamaCard, ItemRow, HollowCheck, etc)"
  ```

---

## Task 2: Landing page rebuild

**Files:** all under `apps/web/src/app/(marketing)/` and `apps/web/src/components/marketing/`.

The design's `src/landing.jsx` is the source of truth. Port each component literally, adapting:
- `Card` → `KodamaCard`
- `MSym` → our `MSym`
- `Tag tone="primary"` → `DesignTag tone="primary"`
- `HollowCheck`, `PriorityDot`, `ItemRow`, `Eyebrow`, `Wordmark` → our new components
- `Button` → existing `@honeydew/ui` `Button` with `variant="default"` (primary) / `variant="outline"` / `variant="ghost"` / sizes `lg` `default` `sm`
- `React.useState` → plain `useState` import
- `onGoDashboard` callback → `<Link href="/register">` or `/login` as appropriate

- [ ] **Step 1: Rewrite `marketing-nav.tsx`**

  ```tsx
  "use client";
  import Link from "next/link";
  import { Button } from "@honeydew/ui";
  import { Wordmark } from "@/components/wordmark";
  import { MSym } from "@/components/msym";

  const NAV_ITEMS = [
    { label: "Features", href: "#features" },
    { label: "How it works", href: "#how" },
    { label: "Pricing", href: "#pricing" },
    { label: "Knowledge base", href: "#kb" },
  ];

  export function MarketingNav() {
    return (
      <nav className="sticky top-0 z-30 border-b border-border/30 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="inline-flex items-center">
              <Wordmark size="md" />
            </Link>
            <span className="hidden items-center gap-2 rounded-md bg-accent/60 px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground md:inline-flex">
              <span aria-hidden className="home-pulse" />
              Early access
            </span>
          </div>
          <div className="hidden items-center gap-7 md:flex">
            {NAV_ITEMS.map((n) => (
              <a key={n.href} href={n.href} className="text-sm text-muted-foreground transition-colors hover:text-primary">
                {n.label}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="hidden text-sm text-muted-foreground transition-colors hover:text-primary md:inline-flex"
            >
              Sign in
            </Link>
            <Button asChild size="default">
              <Link href="/register">
                Start a home
                <MSym name="arrow_forward" size={16} />
              </Link>
            </Button>
          </div>
        </div>
      </nav>
    );
  }
  ```

  If `Button` doesn't support `asChild`, wrap `<Link>` inside `<Button onClick>` via `useRouter().push` or render `<Link className={buttonVariants(...)}>`.

- [ ] **Step 2: Rewrite `hero.tsx` + create `hero-product-stack.tsx`**

  Port the design's `Hero` and `HeroProductStack` components verbatim. The interactive task toggling uses local `useState`. The floating "Home pulse" card and "Appliance" card are absolute-positioned on desktop (`md:block`).

  Full port of `src/landing.jsx` lines 42–228 with these swaps:
  - `onGoDashboard` → `<Link href="/register">`
  - `Card` → `KodamaCard`, `className="kodama-card--lifted"` → `variant="lifted"`, `className="kodama-card--flat"` → `variant="flat"`
  - `MSym`, `HomePulse` via `<span class="home-pulse" />`
  - `Tag tone="primary"` → `DesignTag tone="primary"`
  - `HollowCheck`, `ItemRow` imports from `@/components/...`

- [ ] **Step 3: Rewrite `feature-triad.tsx`**

  Port design's `FeatureTriad` verbatim (lines 231–330). Three `KodamaCard`s, icon + eyebrow + h3 + copy + stub rows/grid per card. Uses `ItemRow` for the Tasks card, inline rows for Maintenance, 2x2 grid for Inventory.

- [ ] **Step 4: Create `entity-linking.tsx`**

  Port design's `EntityLinking` (lines 334–457). Key bits:
  - Absolute-positioned SVG with 5 dashed paths connecting the columns
  - Three-column layout: appliance card (left), link chips (middle), schedule + visits cards (right)
  - Middle column cards use `variant="flat"`
  - Appliance placeholder uses repeating-linear-gradient for a striped photo placeholder

- [ ] **Step 5: Rewrite `home-account-section.tsx`**

  Port design's `HomesSection` (lines 461–557). Interactive home selector with three mocked homes. Keep the "Transfer home to new owner" pill as a Premium "coming soon" indicator.

- [ ] **Step 6: Create `knowledge-tease.tsx`**

  Port `KnowledgeTease` (lines 669–707). Two-column split card: copy left, KB markdown preview right with faux notebook lines.

- [ ] **Step 7: Rewrite `pricing.tsx`**

  Port `Pricing` (lines 561–665). Two cards:
  - Free (outline variant, "Start your home, free" button linking to `/register`)
  - Premium (lifted variant, "Coming soon" tag, "Join the waitlist" button — for now wire to `/register?waitlist=premium` or an anchor; note in commit that waitlist backend is TBD)

- [ ] **Step 8: Rewrite `final-cta.tsx`**

  Port `FinalCTA` (lines 709–729). Centered headline + pulse + two CTAs ("Start your home, free" → `/register`, "See Premium preview" → `#pricing`).

- [ ] **Step 9: Rewrite `marketing-footer.tsx`**

  Port `MarketingFooter` (lines 731–765). Multi-column footer with Product / Company / Legal links, Wordmark + tagline + status indicator, copyright + version marker.

- [ ] **Step 10: Rewrite `page.tsx` composition**

  ```tsx
  import { MarketingNav } from "@/components/marketing/marketing-nav";
  import { Hero } from "@/components/marketing/hero";
  import { FeatureTriad } from "@/components/marketing/feature-triad";
  import { EntityLinking } from "@/components/marketing/entity-linking";
  import { HomeAccountSection } from "@/components/marketing/home-account-section";
  import { KnowledgeTease } from "@/components/marketing/knowledge-tease";
  import { Pricing } from "@/components/marketing/pricing";
  import { FinalCTA } from "@/components/marketing/final-cta";
  import { MarketingFooter } from "@/components/marketing/marketing-footer";

  export default function MarketingPage() {
    return (
      <>
        <MarketingNav />
        <Hero />
        <FeatureTriad />
        <EntityLinking />
        <HomeAccountSection />
        <KnowledgeTease />
        <Pricing />
        <FinalCTA />
        <MarketingFooter />
      </>
    );
  }
  ```

- [ ] **Step 11: Delete `product-story.tsx`** (superseded)

- [ ] **Step 12: Typecheck + build + commit**

  ```bash
  cd apps/web && bun typecheck && bun run build 2>&1 | tail -10
  git add apps/web/src/app/\(marketing\) apps/web/src/components/marketing apps/web/src/components/
  git rm apps/web/src/components/marketing/product-story.tsx
  git commit -m "feat(web): landing page redesign (Kodama Grove facelift)"
  ```

---

## Task 3: App shell — sidebar IA shift

**Files:**
- Modify: `apps/web/src/app/(app)/layout.tsx`
- Rewrite: `apps/web/src/app/(app)/_components/app-shell.tsx`
- Create: `apps/web/src/app/(app)/_components/app-sidebar.tsx`, `app-topbar.tsx`
- Delete: `apps/web/src/components/app-nav.tsx` (top bar nav — replaced)
- Modify: `apps/web/src/app/(app)/layout.tsx` to include Material Symbols font link

The design's `DashSidebar` and dashboard topbar are the source of truth (`src/dashboard.jsx` lines 3–59 and 489–513).

- [ ] **Step 1: Create `app-sidebar.tsx`**

  Nav structure (current routes):
  ```
  Dashboard     /dashboard
  Tasks         /tasks
  Maintenance   /maintenance
  Inventory     /inventory
  Documents     /documents
  Contractors   /contractors
  Plants        /plants
  ```
  (Projects is aspirational — include in the nav but disabled / "Coming soon" style.)

  Port the design's `DashSidebar`:
  ```tsx
  "use client";
  import Link from "next/link";
  import { usePathname } from "next/navigation";
  import { Wordmark } from "@/components/wordmark";
  import { MSym } from "@/components/msym";
  import { useHomeContext } from "@/lib/providers/home-provider";
  import { useHome } from "@/lib/hooks";

  const ITEMS = [
    { href: "/dashboard",   icon: "dashboard",       label: "Dashboard" },
    { href: "/tasks",       icon: "checklist",       label: "Tasks" },
    { href: "/maintenance", icon: "build_circle",    label: "Maintenance" },
    { href: "/inventory",   icon: "inventory_2",     label: "Inventory" },
    { href: "/documents",   icon: "folder",          label: "Documents" },
    { href: "/contractors", icon: "handyman",        label: "Contractors" },
    { href: "/plants",      icon: "local_florist",   label: "Plants" },
    // Projects omitted (on the roadmap)
  ];

  export function AppSidebar() {
    const { homeId } = useHomeContext();
    const { data: home } = useHome(homeId);
    const pathname = usePathname();

    return (
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-border/30 bg-sidebar px-3 py-5">
        <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-2">
          <Wordmark size="md" />
        </Link>

        {/* Home switcher */}
        <button className="mb-5 flex items-center gap-3 rounded-md border border-border/30 bg-card px-3 py-2 text-left shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent">
          <div
            className="h-8 w-8 shrink-0 rounded-md border border-border/30"
            style={{
              backgroundImage:
                "repeating-linear-gradient(135deg, oklch(0.88 0.05 91) 0 6px, oklch(0.84 0.07 90) 6px 7px)",
            }}
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm text-foreground">{home?.name ?? "Home"}</div>
            <div className="truncate text-[11px] text-muted-foreground">{home?.address ?? "—"}</div>
          </div>
          <MSym name="unfold_more" size={14} className="text-muted-foreground" />
        </button>

        <nav className="flex-1 space-y-0.5">
          {ITEMS.map((it) => {
            const active = pathname.startsWith(it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-sidebar-accent text-foreground shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)]"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                }`}
              >
                <MSym name={it.icon} size={16} />
                <span className="flex-1">{it.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 space-y-2">
          <Link
            href="/settings"
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
          >
            <MSym name="settings" size={16} /> Settings
          </Link>
          <div className="rounded-md border border-primary/20 bg-primary/10 p-3">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-primary">
              <MSym name="bolt" size={12} fill={1} /> Premium preview
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Transfer, tenant mode, mobile app — on the roadmap.
            </p>
          </div>
        </div>
      </aside>
    );
  }
  ```

  Home switcher dropdown: for this pass just renders as a static button showing the active home. Clicking could route to a future switcher. Note in commit that this is a placeholder.

- [ ] **Step 2: Create `app-topbar.tsx`**

  Port the design's topbar (`src/dashboard.jsx` lines 489–513). It has:
  - Breadcrumb/heading (home name, weekday, page title)
  - Search input with Cmd+K kbd
  - Notifications button
  - "New" button
  - Avatar

  For this pass, make `title` + `eyebrow` props so each page supplies its own. Search, notifications, and New stay as UI-only for this pass (no real implementation).

  ```tsx
  "use client";
  import { MSym } from "@/components/msym";
  import { Button } from "@honeydew/ui";
  import { useHomeContext } from "@/lib/providers/home-provider";
  import { useHome } from "@/lib/hooks";

  export function AppTopbar({
    title,
    eyebrow,
  }: {
    title: string;
    eyebrow?: string;
  }) {
    const { homeId, userEmail } = useHomeContext();
    const { data: home } = useHome(homeId);
    const weekday = new Date().toLocaleDateString("en-US", { weekday: "long" });
    const initials = (userEmail ?? "U").slice(0, 2).toUpperCase();

    return (
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-border/30 bg-background/85 px-6 py-4 backdrop-blur md:px-8">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
            {eyebrow ?? `${home?.name ?? "Home"} · ${weekday}`}
          </div>
          <h1 className="font-serif text-2xl leading-tight tracking-tight text-foreground">{title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative hidden md:block">
            <MSym
              name="search"
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              className="h-9 w-72 rounded-md border border-border/40 bg-card pl-9 pr-24 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:ring-1 focus:ring-ring"
              placeholder="Search tasks, inventory, docs…"
              disabled
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground">
              ⌘ K
            </kbd>
          </div>
          <button
            type="button"
            className="relative rounded-md border border-border/40 bg-card p-2 shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
            aria-label="Notifications"
          >
            <MSym name="notifications" size={16} />
          </button>
          <Button size="sm">
            <MSym name="add" size={14} />
            New
          </Button>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/25 font-serif text-sm text-primary">
            {initials}
          </div>
        </div>
      </div>
    );
  }
  ```

  Pages can override the page title via a separate mechanism; for now each page renders its own topbar so it can set the title. Or, simpler for this pass: the topbar is rendered by `app-shell.tsx` with a default title, and the page heading IS the topbar's `<h1>`. Pick one approach; if per-page titles are easy, do that.

  Actual implementation: expose a `PageHeader` component each page uses, and have AppShell render a thinner topbar with only the utility items (search/notifications/New/avatar). Page content then starts with its own `<PageHeader>`. Simpler and closer to how Next.js App Router pages work.

  Revised app-topbar.tsx: ONLY renders the right-side utility row (search, notifications, New, avatar). No title. Pages supply their own headings.

- [ ] **Step 3: Rewrite `app-shell.tsx`**

  ```tsx
  import { AppSidebar } from "./app-sidebar";
  import { AppTopbar } from "./app-topbar";

  export function AppShell({ children }: { children: React.ReactNode }) {
    return (
      <div className="flex min-h-screen">
        <AppSidebar />
        <main className="relative flex-1 overflow-x-hidden">
          <AppTopbar />
          <div className="mx-auto max-w-7xl p-6 md:p-8">{children}</div>
        </main>
      </div>
    );
  }
  ```

- [ ] **Step 4: Modify `apps/web/src/app/(app)/layout.tsx`**

  Keep the existing `requireAuth` + `serverApi.get<Home>` pattern. Swap the old `<AppShell homeName=... homeId=... userId=...>` call for `<AppShell>{children}</AppShell>`. The home context comes from `HomeProvider`.

  Also add Material Symbols link to the `(app)` layout if it's not already loaded globally:
  ```tsx
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
    precedence="default"
  />
  ```

- [ ] **Step 5: Delete `app-nav.tsx`**

  Check for other references (`grep -rn 'app-nav' apps/web/src/`). Remove imports.

- [ ] **Step 6: Update all `(app)/*/page.tsx` page wrappers**

  Each page currently relies on AppShell rendering the top nav. With the sidebar shift, pages still render inside `<main>` via children injection — no change needed per-page UNLESS they had a "container" wrapper that now duplicates sizing. Verify width/padding on each page after the shell change.

- [ ] **Step 7: Typecheck + build + commit**

  ```bash
  bun --filter=@honeydew/web typecheck && bun --filter=@honeydew/web build
  git add apps/web/src/app/\(app\)/ apps/web/src/components/
  git rm apps/web/src/components/app-nav.tsx
  git commit -m "feat(web): app shell — left sidebar IA shift"
  ```

---

## Task 4: Dashboard facelift

**Files:** `apps/web/src/app/(app)/dashboard/page.tsx` + new `_components/*.tsx`.

Design: `src/dashboard.jsx` lines 83–533. Structure:

```
<AppShell> (provided by layout)
  <PageHeader>Dashboard + eyebrow</PageHeader>
  <TopStrip />         — Pulse (placeholder) + Today (seasonal greeting)
  <WorkColumns />      — Open work + Maintenance
  <ProjectsCard + ContractorsCard />
  <WarrantyRunway />
  <ActivityAndCapture />
  <DashboardFooter />  — "All in sync" status
```

- [ ] **Step 1: `top-strip.tsx`** — Pulse placeholder + Today strip

  Pulse card: replace the score ring with a "Coming soon" chip per user directive. Use the same `KodamaCard` lifted variant, same layout, but replace the left `<PulseRing score={94} />` with:

  ```tsx
  <div className="flex h-[132px] w-[132px] flex-col items-center justify-center rounded-full border-2 border-dashed border-border/40 text-center">
    <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Home pulse</div>
    <div className="mt-1 text-[11px] text-muted-foreground">On the roadmap</div>
  </div>
  ```

  Keep the right-hand summary list — but wire each line to real data:
  - Maintenance on track → `useMaintenanceItems(homeId)` + `useAllMaintenanceCompletions(homeId)` — show "{overdue} overdue · {upcoming} upcoming"
  - Warranties healthy → `useWarranties(homeId)` — show "{expiringIn90d} expire in 90d"
  - Receipts current → show static "On the roadmap" or derive from documents
  - All in sync → last fetch time ("Last: {minutesAgo}m ago" or "just now")

  Today strip: drop the weather block entirely (replace `58°` / `feels 56` with nothing). Keep the headline and three stat cards. Make the headline a seasonal greeting derived from the current month ("Cool and dry — good window for exterior work" is too specific; use something generic like "A quiet week ahead" or "Four open items this week"). Three stat cards:
  - "chores queued" → open tasks count
  - "spent · Month" → placeholder "—" or skip (we don't track spend)
  - Seasonal label → use `@honeydew/core`'s `getCurrentSeason()`

- [ ] **Step 2: `work-columns.tsx`**

  Port the design's `WorkColumns` (lines 151–244):
  - **Open work** card with quick-add input (non-functional, wire later), overdue callout, list of tasks with priority dots + entity link hint. Use `useTasks(homeId)` sorted by dueDate asc. Filter top 4–5. Link hint: show the first linked entity (contractor/document) if available — skip for this pass if it requires extra fetches per row; use a truncated description instead. "See all" link goes to `/tasks`.
  - **Maintenance** card showing next 5 upcoming items. Use `useMaintenanceItems(homeId)` sorted by `nextDueAt`. Color tone depends on `nextDueAt` vs now: overdue = destructive, due within 7d = warning, else muted.

- [ ] **Step 3: `projects-card.tsx`**

  Port the design's `ProjectsCard` verbatim but with HARDCODED mock data (two projects: "Kitchen refresh" in progress with phase timeline, "Back deck resealing" in planning). Add a "Coming soon" badge on the card header since projects aren't a real feature yet. The animated ping on the active phase is a nice touch — keep it.

- [ ] **Step 4: `contractors-card.tsx`**

  Port `ContractorsCard`. Use `useContractors(homeId)` limited to 3–4 most recent. Skip the rating dots (we don't have ratings) OR show 5 muted dots per contractor as a placeholder ("rolodex rating on the roadmap" — note in code comment). Use initials as the avatar fallback.

- [ ] **Step 5: `warranty-runway.tsx`**

  Port `WarrantyRunway`. Use `useWarranties(homeId)`, sort by `expiresAt` asc, take top 5. For each warranty compute:
  - `pct` = fraction of total warranty period elapsed (from `createdAt` to `expiresAt`, now relative to that window). If no creation baseline, use 50% as a simple display.
  - Actually: compute runway as "months remaining" / "total expected months". If we don't know total months, a simpler display: just show the expiry month/year as a label on the bar and color code by days remaining. Make the bar fill proportional to days-remaining / max-shown-days (e.g., 20 years).
  - Tone: `primary` if > 5y remaining, `muted` if 1–5y, `warning` if < 1y.
  - Name → `warranty.name` (falls back to linked inventory item if available).

  Simpler: skip the fancy runway math for now, show a list like:
  ```
  Rheem water heater          Expires Jan 2028     4y 2m left
  Bosch dishwasher            Expires Aug 2026     4m left    [warning]
  ```
  Rendered with the same horizontal bar UX as the design but fill= (remaining_days / 20yr_window) × 100, which gives the same visual effect.

- [ ] **Step 6: `activity-stream.tsx`**

  Derive activity from real data:
  - Recent task completions (tasks with `completedAt` in last 30 days)
  - Recent maintenance completions (`useAllMaintenanceCompletions(homeId)`)
  - Merge + sort desc by timestamp, take top 5

  Render in the design's connected-list style (vertical thin line connecting the icon chips). Each entry shows the event title, entity name, "by {userEmail prefix}" if we have it, and relative time.

- [ ] **Step 7: `quick-capture.tsx`** + `transfer-teaser.tsx`

  Quick capture: port verbatim but make all tiles disabled with a "Coming soon" overlay (or clickable and going to an explainer page). The whole panel is aspirational; show it as a preview.

  Transfer teaser: port verbatim, wire "Join the waitlist" to a mailto or `/register?waitlist=premium`. Copy stays as "coming soon" / "on the roadmap".

- [ ] **Step 8: Rewrite `dashboard/page.tsx`**

  ```tsx
  "use client";
  import { useHomeContext } from "@/lib/providers/home-provider";
  import { TopStrip } from "./_components/top-strip";
  import { WorkColumns } from "./_components/work-columns";
  import { ProjectsCard } from "./_components/projects-card";
  import { ContractorsCard } from "./_components/contractors-card";
  import { WarrantyRunway } from "./_components/warranty-runway";
  import { ActivityStream } from "./_components/activity-stream";
  import { QuickCapture } from "./_components/quick-capture";
  import { TransferTeaser } from "./_components/transfer-teaser";

  export default function DashboardPage() {
    const { homeId } = useHomeContext();
    return (
      <div className="space-y-4">
        <TopStrip homeId={homeId} />
        <WorkColumns homeId={homeId} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
          <ProjectsCard />
          <ContractorsCard homeId={homeId} />
        </div>
        <WarrantyRunway homeId={homeId} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
          <ActivityStream homeId={homeId} />
          <div className="space-y-4">
            <QuickCapture />
            <TransferTeaser />
          </div>
        </div>
        {/* Footer marker */}
        <div className="flex items-center justify-between pt-2 pb-8 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-2">
            <span aria-hidden className="home-pulse" /> All in sync
          </div>
          <div className="font-mono">honeydew · kodama-grove</div>
        </div>
      </div>
    );
  }
  ```

  Each child component accepts `homeId` and calls the appropriate React Query hooks.

- [ ] **Step 9: Typecheck + build + deploy**

  ```bash
  bun --filter=@honeydew/web typecheck
  cd apps/web && bun run build
  git add apps/web/src/app/\(app\)/dashboard/
  git commit -m "feat(web): dashboard facelift with real data + aspirational placeholders"
  cd apps/web && bun run deploy
  ```

---

## Task 5: Verification + push

- [ ] **Step 1: Full workspace typecheck + lint**
  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun run typecheck && bun run lint
  ```
- [ ] **Step 2: Web production build**
  ```bash
  cd apps/web && bun run build
  ```
- [ ] **Step 3: Deploy both if needed**
  - API worker: NO changes — no redeploy
  - Web worker: redeploy if not already done in Task 4
- [ ] **Step 4: Smoke test production**
  - Visit `https://honeydewdone.app/` — new landing renders, CTAs route to `/register` + `/login`, nav anchors work
  - Log in with a test account — new sidebar renders, navigation works between pages, dashboard shows real data
  - Spot-check each `(app)` page still renders under the new shell (no broken layouts, no duplicate headers)
- [ ] **Step 5: Push**
  ```bash
  git push
  ```

---

## Guardrails for implementing agents

- The design's copy is FINAL — don't paraphrase. Translate literally.
- Don't introduce new dependencies (no Radix Select, no framer-motion, no new icon libraries).
- `Material Symbols Outlined` font is the ONLY icon set for this design. Don't substitute Lucide icons — the design's aesthetic depends on MSO's specific weight/style.
- Preserve lint baseline (0 errors / 0 warnings per latest snapshot). Biome auto-format on save is fine.
- Don't edit generated files (`worker-configuration.d.ts`, `.next`, db migration snapshots).
- If a section requires data the API doesn't expose cleanly (e.g., cross-entity activity), add a `// TODO: needs aggregated endpoint` comment and use derived client-side data for this pass.
- App shell change affects every `(app)/*/page.tsx`. After the shell rewrite, visit every page in dev and verify no duplicate headings or broken layouts. Common issue: pages that previously had their own `<header>` or `max-w-*` wrapper may now be too constrained or duplicate the shell's wrapper.
