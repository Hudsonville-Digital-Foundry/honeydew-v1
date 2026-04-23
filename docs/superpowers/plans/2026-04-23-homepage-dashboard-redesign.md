# Homepage & Dashboard Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Aether Mist design system with Kodama Grove, fully rewrite the landing page with warm organic design and "living encyclopedia" messaging, and audit the dashboard for visual consistency using vanilla shadcn components.

**Architecture:** Three phases in dependency order. Phase 1 (Foundation) installs Kodama Grove tokens + fonts + Card component — everything else depends on this. Phase 2 (Dashboard) replaces hand-rolled components with shadcn primitives and Kodama token classes. Phase 3 (Landing page) rewrites all marketing components with new narrative and visual direction. All CSS changes flow from `packages/ui/src/styles/globals.css`.

**Tech Stack:** Next.js App Router, Tailwind CSS v4 (`@theme inline`), shadcn/ui new-york style, next/font/google (Merriweather + Source Serif 4 + JetBrains Mono), Lucide icons.

---

## File Map

**Modified:**
- `packages/ui/src/styles/globals.css` — replace Aether @theme tokens + utilities with Kodama Grove
- `packages/ui/src/index.ts` — export Card
- `apps/web/src/app/layout.tsx` — swap Inter for Kodama Grove fonts
- `apps/web/src/app/(app)/dashboard/page.tsx` — replace Section with Card, remove aether-* classes throughout
- `apps/web/src/components/app-nav.tsx` — update active states, remove HomePulse from sidebar identity bar
- `apps/web/src/data/marketing.ts` — full copy rewrite, update feature triad data to use Lucide icons
- `apps/web/src/components/marketing/marketing-nav.tsx` — slim solid bar
- `apps/web/src/components/marketing/hero.tsx` — editorial two-column layout
- `apps/web/src/components/marketing/feature-triad.tsx` — Do/Know/Stays with shadcn Card, Lucide icons
- `apps/web/src/components/marketing/product-story.tsx` — warm Card surfaces, remove glassmorphism
- `apps/web/src/components/marketing/home-account-section.tsx` — Kodama token reskin
- `apps/web/src/components/marketing/pricing.tsx` — warm Card surfaces
- `apps/web/src/components/marketing/final-cta.tsx` — "Get it Honey, Done." section
- `apps/web/src/components/marketing/marketing-footer.tsx` — Kodama token reskin

**Created:**
- `packages/ui/src/components/card.tsx` — shadcn Card component (via shadcn CLI)

---

## Phase 1: Foundation

### Task 1: Replace globals.css with Kodama Grove tokens

The current `packages/ui/src/styles/globals.css` uses an `@theme inline` block with Aether Mist hex values. Replace it entirely with Kodama Grove OKLCH values. Also add a separate `@theme` block (not inline) for font variables, because `@theme inline` doesn't emit CSS custom properties — font values need to be real CSS properties so `var(--font-merriweather)` works from next/font.

**Files:**
- Modify: `packages/ui/src/styles/globals.css`

- [ ] **Step 1: Check whether apps/web/src/app/globals.css exists separately**

```bash
cat apps/web/src/app/globals.css
```

If it exists and imports from packages/ui, leave it alone. If it has its own `@theme` or Aether-specific content, update it the same way as below.

- [ ] **Step 2: Replace packages/ui/src/styles/globals.css**

Write the full file content:

```css
@theme inline {
  /* Kodama Grove — light mode */
  --color-background: oklch(0.8798 0.0534 91.7893);
  --color-foreground: oklch(0.4265 0.0310 59.2153);
  --color-card: oklch(0.8937 0.0395 87.5676);
  --color-card-foreground: oklch(0.4265 0.0310 59.2153);
  --color-popover: oklch(0.9378 0.0331 89.8515);
  --color-popover-foreground: oklch(0.4265 0.0310 59.2153);
  --color-primary: oklch(0.6657 0.1050 118.9078);
  --color-primary-foreground: oklch(0.9882 0.0069 88.6415);
  --color-secondary: oklch(0.8532 0.0631 91.1493);
  --color-secondary-foreground: oklch(0.4265 0.0310 59.2153);
  --color-muted: oklch(0.8532 0.0631 91.1493);
  --color-muted-foreground: oklch(0.5761 0.0259 60.9323);
  --color-accent: oklch(0.8361 0.0713 90.3269);
  --color-accent-foreground: oklch(0.4265 0.0310 59.2153);
  --color-destructive: oklch(0.7136 0.0981 29.9827);
  --color-destructive-foreground: oklch(0.9790 0.0082 91.4818);
  --color-border: oklch(0.6918 0.0440 59.8448);
  --color-input: oklch(0.8361 0.0713 90.3269);
  --color-ring: oklch(0.7350 0.0564 130.8494);
  --color-chart-1: oklch(0.7350 0.0564 130.8494);
  --color-chart-2: oklch(0.6762 0.0567 132.4479);
  --color-chart-3: oklch(0.8185 0.0332 136.6539);
  --color-chart-4: oklch(0.5929 0.0464 137.6224);
  --color-chart-5: oklch(0.5183 0.0390 137.1892);
  --color-sidebar: oklch(0.8631 0.0645 90.5161);
  --color-sidebar-foreground: oklch(0.4265 0.0310 59.2153);
  --color-sidebar-primary: oklch(0.7350 0.0564 130.8494);
  --color-sidebar-primary-foreground: oklch(0.9882 0.0069 88.6415);
  --color-sidebar-accent: oklch(0.9225 0.0169 88.0027);
  --color-sidebar-accent-foreground: oklch(0.4265 0.0310 59.2153);
  --color-sidebar-border: oklch(0.9073 0.0170 88.0044);
  --color-sidebar-ring: oklch(0.7350 0.0564 130.8494);

  /* Warning — warm amber for "due soon" status */
  --color-warning: oklch(0.72 0.10 65);
  --color-warning-foreground: oklch(0.30 0.05 65);

  --radius: 0.425rem;

  /* Kodama shadow tokens */
  --shadow-2xs: 3px 3px 2px 0px hsl(88 22% 35% / 0.07);
  --shadow-xs: 3px 3px 2px 0px hsl(88 22% 35% / 0.07);
  --shadow-sm: 3px 3px 2px 0px hsl(88 22% 35% / 0.15), 3px 1px 2px -1px hsl(88 22% 35% / 0.15);
  --shadow-md: 3px 3px 2px 0px hsl(88 22% 35% / 0.15), 3px 2px 4px -1px hsl(88 22% 35% / 0.15);
  --shadow-lg: 3px 3px 2px 0px hsl(88 22% 35% / 0.15), 3px 4px 6px -1px hsl(88 22% 35% / 0.15);
  --shadow-xl: 3px 3px 2px 0px hsl(88 22% 35% / 0.15), 3px 8px 10px -1px hsl(88 22% 35% / 0.15);
  --shadow-2xl: 3px 3px 2px 0px hsl(88 22% 35% / 0.38);
}

/* Font tokens — separate @theme (not inline) so next/font var() references resolve */
@theme {
  --font-sans: var(--font-merriweather), Merriweather, serif;
  --font-serif: var(--font-source-serif), "Source Serif 4", serif;
  --font-mono: var(--font-jetbrains), "JetBrains Mono", monospace;
}

/* Home Pulse — single semantic instance for sync indicator */
.home-pulse {
  position: relative;
  width: 8px;
  height: 8px;
  background-color: var(--color-primary);
  border-radius: 9999px;
  flex-shrink: 0;
  display: inline-block;
}

.home-pulse::before,
.home-pulse::after {
  content: "";
  position: absolute;
  inset: -4px;
  border: 1px solid var(--color-primary);
  border-radius: 9999px;
  opacity: 0;
  animation: home-pulse-ring 2.4s ease-out infinite;
}

.home-pulse::after {
  animation-delay: 1.2s;
}

@keyframes home-pulse-ring {
  0%  { transform: scale(0.8); opacity: 0.6; }
  100% { transform: scale(2.4); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .home-pulse::before,
  .home-pulse::after {
    animation: none;
    opacity: 0.4;
    transform: none;
  }
}

@layer base {
  body {
    @apply bg-background text-foreground font-sans;
    letter-spacing: 0em;
  }
}
```

- [ ] **Step 3: Verify typecheck passes (broken classes from removed tokens are expected — will be fixed in later tasks)**

```bash
cd /path/to/repo && bun typecheck 2>&1 | head -40
```

TypeScript errors are expected here since `aether-*` classes are not real TS types. CSS compilation errors would be a real concern — check for those in the dev server instead.

- [ ] **Step 4: Commit**

```bash
git add packages/ui/src/styles/globals.css
git commit -m "feat: install Kodama Grove theme tokens"
```

---

### Task 2: Load Kodama Grove fonts in layout.tsx

Replace Inter with Merriweather (body/UI), Source Serif 4 (display headings), JetBrains Mono (data/code).

**Files:**
- Modify: `apps/web/src/app/layout.tsx`

- [ ] **Step 1: Replace layout.tsx**

```tsx
import type { Metadata } from "next";
import { JetBrains_Mono, Merriweather, Source_Serif_4 } from "next/font/google";
import { QueryProvider } from "@/lib/query-provider";
import "./globals.css";

const merriweather = Merriweather({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  variable: "--font-merriweather",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-source-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://honeydewdone.app",
  ),
  title: "Honeydew — your home's living encyclopedia",
  description:
    "Honeydew tracks your tasks, maintenance, and home history — and stays with the house when you move on.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${merriweather.variable} ${sourceSerif.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 2: Verify typecheck**

```bash
bun typecheck 2>&1 | grep "layout.tsx"
```

Expected: no errors from layout.tsx.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/layout.tsx
git commit -m "feat: load Kodama Grove fonts (Merriweather, Source Serif 4, JetBrains Mono)"
```

---

### Task 3: Install Card component and export from packages/ui

**Files:**
- Create: `packages/ui/src/components/card.tsx` (via CLI)
- Modify: `packages/ui/src/index.ts`

- [ ] **Step 1: Install Card via shadcn from apps/web**

```bash
cd apps/web && bunx shadcn add card
```

This installs `card.tsx` into `packages/ui/src/components/` per `components.json` alias config.

- [ ] **Step 2: Verify the file was created**

```bash
ls packages/ui/src/components/card.tsx
```

Expected: file exists.

- [ ] **Step 3: Export Card from packages/ui/src/index.ts**

Add after the existing Badge export:

```ts
export {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./components/card";
```

- [ ] **Step 4: Verify typecheck**

```bash
bun typecheck 2>&1 | grep -E "(card|index)"
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/components/card.tsx packages/ui/src/index.ts
git commit -m "feat: add Card component to @honeydew/ui"
```

---

## Phase 2: Dashboard Audit

### Task 4: Replace hand-rolled Section with shadcn Card in dashboard

The `Section` component in `dashboard/page.tsx` wraps content in a `<div className="rounded-2xl bg-card px-5 whisper-lift">`. Replace it with `Card` + `CardHeader` + `CardContent`. The `whisper-lift` utility no longer exists — use `shadow-sm` (Kodama shadow token).

**Files:**
- Modify: `apps/web/src/app/(app)/dashboard/page.tsx`

- [ ] **Step 1: Update the Section component at the bottom of dashboard/page.tsx**

Replace the entire `Section` function:

```tsx
function Section({
  icon,
  title,
  count,
  href,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6">
      <Card className="shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4">
          <div className="flex items-center gap-2">
            {icon}
            <h2 className="text-sm font-semibold text-foreground">{title}</h2>
            {count !== undefined && (
              <span className="text-xs text-muted-foreground">· {count}</span>
            )}
          </div>
          <Link
            href={href}
            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            See all →
          </Link>
        </CardHeader>
        <CardContent className="px-5 pb-2">{children}</CardContent>
      </Card>
    </section>
  );
}
```

- [ ] **Step 2: Add Card imports at the top of dashboard/page.tsx**

Add to the existing `@honeydew/ui` import:

```tsx
import { Badge, Card, CardContent, CardHeader, cn, HomePulse } from "@honeydew/ui";
```

- [ ] **Step 3: Update the dashboard header — remove mesh-wash, update title styling**

Replace the `<main>` opening and header:

```tsx
return (
  <main className="mx-auto max-w-2xl p-6 md:p-8">
    <div className="mb-8 flex items-end justify-between">
      <h1 className="text-3xl font-semibold text-foreground">Dashboard</h1>
      <SyncIndicator status={syncStatus} />
    </div>
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/(app)/dashboard/page.tsx
git commit -m "feat: replace hand-rolled Section with shadcn Card in dashboard"
```

---

### Task 5: Restyle dashboard row components — remove all aether-* classes

Replace every `text-aether-*`, `bg-aether-*`, and removed utility class in `MaintenanceRow`, `TaskRow`, the priority dot map, and `ActivityRow`.

**Files:**
- Modify: `apps/web/src/app/(app)/dashboard/page.tsx`

- [ ] **Step 1: Replace the PRIORITY_DOT_SIZE map**

```tsx
const PRIORITY_DOT_SIZE: Record<Task["priority"], string> = {
  low: "h-1.5 w-1.5 bg-border",
  medium: "h-2 w-2 bg-muted-foreground",
  high: "h-2 w-2 bg-primary",
  urgent: "h-2.5 w-2.5 bg-destructive",
};
```

- [ ] **Step 2: Replace MaintenanceRow**

```tsx
function MaintenanceRow({
  item,
  now,
  onComplete,
}: {
  item: MaintenanceItem;
  now: Date;
  onComplete: () => void;
}) {
  const isOverdue = item.nextDueAt !== null && item.nextDueAt < now;
  const [completing, setCompleting] = useState(false);
  const daysUntil =
    item.nextDueAt !== null
      ? Math.round((item.nextDueAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

  let dateLabel = "";
  if (daysUntil !== null) {
    if (daysUntil < 0) {
      const d = Math.abs(daysUntil);
      dateLabel = d === 1 ? "Yesterday" : `${d}d ago`;
    } else if (daysUntil === 0) {
      dateLabel = "Today";
    } else if (daysUntil === 1) {
      dateLabel = "Tomorrow";
    } else {
      dateLabel = `In ${daysUntil}d`;
    }
  }

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    onComplete();
    setTimeout(() => setCompleting(false), 500);
  }

  return (
    <div className="flex items-center gap-3 py-4 first:pt-2 last:pb-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={completing}
        className={cn(
          "shrink-0 transition-colors",
          isOverdue
            ? "text-destructive hover:text-foreground"
            : "text-muted-foreground hover:text-primary",
          completing && "text-primary",
        )}
        aria-label={`Complete "${item.title}"`}
      >
        {completing ? (
          <CheckCircle2 className="h-4 w-4" />
        ) : (
          <Circle className="h-4 w-4" />
        )}
      </button>
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
        {item.title}
      </span>
      {dateLabel && (
        <span
          className={cn(
            "shrink-0 text-xs",
            isOverdue ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {dateLabel}
        </span>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Replace TaskRow**

```tsx
function TaskRow({
  task,
  onComplete,
}: {
  task: Task;
  onComplete: () => void;
}) {
  const [completing, setCompleting] = useState(false);

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    onComplete();
    setTimeout(() => setCompleting(false), 500);
  }

  return (
    <div className="flex items-center gap-3 py-4 first:pt-2 last:pb-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={completing}
        className={cn(
          "shrink-0 transition-colors text-muted-foreground hover:text-primary",
          completing && "text-primary",
        )}
        aria-label={`Complete "${task.title}"`}
      >
        {completing ? (
          <CheckCircle2 className="h-4 w-4" />
        ) : (
          <Circle className="h-4 w-4" />
        )}
      </button>
      <span
        className={cn("shrink-0 rounded-full", PRIORITY_DOT_SIZE[task.priority])}
        title={`${task.priority} priority`}
      />
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
        {task.title}
      </span>
      {task.dueDate && (
        <span className="shrink-0 text-xs text-muted-foreground">
          {task.dueDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </span>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Replace ActivityRow**

```tsx
function ActivityRow({ activity, now }: { activity: ActivityItem; now: Date }) {
  const diff = now.getTime() - activity.timestamp.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  let timeLabel: string;
  if (minutes < 1) timeLabel = "Just now";
  else if (minutes < 60) timeLabel = `${minutes}m ago`;
  else if (hours < 24) timeLabel = `${hours}h ago`;
  else if (days === 1) timeLabel = "Yesterday";
  else if (days < 7) timeLabel = `${days}d ago`;
  else
    timeLabel = activity.timestamp.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

  return (
    <div className="flex items-center gap-3 py-3 first:pt-2 last:pb-2">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
        {activity.label}
      </span>
      <span className="shrink-0 text-xs text-border">{timeLabel}</span>
    </div>
  );
}
```

- [ ] **Step 5: Update WarrantyWatch section — replace aether status classes**

Find the warranty watch rendering block in `DashboardPage`. Replace the inline `cn` color logic:

```tsx
{warrantyWatch.map((w) => {
  const daysUntil = Math.round((w.expiresAt.getTime() - now.getTime()) / 86400000);
  const isExpired = daysUntil < 0;
  const isUrgent = daysUntil >= 0 && daysUntil <= 30;
  const itemName = inventoryNameMap.get(w.inventoryItemId) ?? "Unknown item";
  const label = isExpired
    ? `Expired ${Math.abs(daysUntil)}d ago`
    : `Expires in ${daysUntil}d`;

  return (
    <div key={w.id} className="flex items-center gap-3 py-3 first:pt-2 last:pb-2">
      <ShieldCheck
        className={cn(
          "h-3.5 w-3.5 shrink-0",
          isExpired || isUrgent ? "text-destructive" : "text-muted-foreground",
        )}
      />
      <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
        {itemName} — {w.name}
      </span>
      <span
        className={cn(
          "shrink-0 text-xs",
          isExpired || isUrgent ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
    </div>
  );
})}
```

- [ ] **Step 6: Update seasonal tips section — replace aether classes**

Find the "This season" section. Replace `text-aether-forest` / `text-aether-text` / `text-aether-text-muted` / `text-aether-mint`:

```tsx
<a href="/settings" className="text-primary underline underline-offset-4 hover:text-foreground">
  Set your climate zone
</a>
```

And in the season task rows:
```tsx
<p className="text-sm text-foreground">{task.title}</p>
<p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{task.description}</p>
```

- [ ] **Step 7: Update overdue Section icon**

```tsx
icon={<Circle className="h-3 w-3 fill-destructive text-destructive" />}
```

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/app/(app)/dashboard/page.tsx
git commit -m "feat: restyle dashboard rows with Kodama Grove tokens"
```

---

### Task 6: Update SyncIndicator and EmptyState

SyncIndicator: keep the single HomePulse, wrap status text in Badge. EmptyState: remove HomePulse, use `Home` icon.

**Files:**
- Modify: `apps/web/src/app/(app)/dashboard/page.tsx`

- [ ] **Step 1: Replace SyncIndicator**

```tsx
function SyncIndicator({
  status,
}: {
  status: "idle" | "syncing" | "offline" | "error";
}) {
  if (status === "idle" || status === "syncing") {
    return (
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        <HomePulse />
        <Badge variant="outline" className="text-[10px] font-normal">
          {status === "syncing" ? "Syncing…" : "In sync"}
        </Badge>
      </span>
    );
  }
  if (status === "offline") {
    return (
      <Badge variant="secondary" className="text-[10px] font-normal gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
        Saved locally
      </Badge>
    );
  }
  return (
    <Badge variant="destructive" className="text-[10px] font-normal gap-1.5">
      <span className="h-1.5 w-1.5 rounded-full bg-destructive-foreground" />
      Sync error
    </Badge>
  );
}
```

- [ ] **Step 2: Replace EmptyState**

Add `Home` to the lucide-react import at the top of the file:
```tsx
import { CalendarClock, CheckCircle2, Circle, ClipboardList, History, Home, Leaf, ShieldCheck, Wrench } from "lucide-react";
```

Replace the `EmptyState` function:

```tsx
function EmptyState({ nextItem }: { nextItem: MaintenanceItem | undefined }) {
  const tagline = (() => {
    if (!nextItem || !nextItem.nextDueAt) {
      return "Nothing on the calendar. Add a task or maintenance item to get started.";
    }
    const date = nextItem.nextDueAt.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
    });
    return `Next up: ${nextItem.title.toLowerCase()} — ${date}.`;
  })();

  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <Home className="h-8 w-8 text-muted-foreground" />
      <p className="text-2xl font-semibold text-foreground">All caught up.</p>
      <p className="max-w-xs text-sm text-muted-foreground">{tagline}</p>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/(app)/dashboard/page.tsx
git commit -m "feat: update SyncIndicator with Badge, remove HomePulse from EmptyState"
```

---

### Task 7: Update app-nav.tsx — active states and sidebar identity

Remove HomePulse from the sidebar home identity bar. Replace all `aether-*` classes and `glass-surface`/`soft-float` utilities.

**Files:**
- Modify: `apps/web/src/components/app-nav.tsx`

- [ ] **Step 1: Replace the full Sidebar component**

```tsx
export function Sidebar({ homeName, homeId: _homeId }: { homeName: string; homeId: string }) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <TooltipProvider delayDuration={0}>
      <aside className="flex h-full w-56 flex-col bg-sidebar border-r border-sidebar-border">
        {/* Home identity */}
        <div className="flex h-14 items-center gap-2.5 px-4 border-b border-sidebar-border">
          <span className="truncate text-sm font-semibold text-sidebar-foreground">{homeName}</span>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto p-2">
          <ul className="space-y-0.5">
            {navItems.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={cn(
                      "flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                        : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Settings + sign out at bottom */}
        <div className="p-2 border-t border-sidebar-border">
          <Link
            href="/settings"
            className={cn(
              "flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors",
              pathname.startsWith("/settings")
                ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50",
            )}
          >
            <Settings className="h-4 w-4 shrink-0" />
            Settings
          </Link>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/login");
            }}
            className="flex w-full items-center gap-3 rounded-full px-3 py-2 text-sm text-sidebar-foreground/60 transition-colors hover:text-sidebar-foreground"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Sign out
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
```

- [ ] **Step 2: Replace BottomTabBar**

```tsx
export function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-card border border-border px-2 py-2 shadow-lg md:hidden">
      {mobileNavItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-full px-3 py-1.5 text-[10px] transition-colors",
              active
                ? "bg-accent text-accent-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
```

- [ ] **Step 3: Remove the HomePulse import since it's no longer used in this file**

Change the import line:
```tsx
import { cn, TooltipProvider } from "@honeydew/ui";
```

- [ ] **Step 4: Verify typecheck**

```bash
bun typecheck 2>&1 | grep "app-nav"
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/app-nav.tsx
git commit -m "feat: update app nav with Kodama Grove tokens, remove HomePulse from sidebar"
```

---

## Phase 3: Landing Page

### Task 8: Update marketing.ts — full copy rewrite

Replace all Aether-era copy with the new "living encyclopedia" narrative. Also replace the `featureTriad` icon fields (currently Google Material Icon name strings) with Lucide component references — but since `marketing.ts` is a data file, use string identifiers and map them to Lucide components in the component itself.

**Files:**
- Modify: `apps/web/src/data/marketing.ts`

- [ ] **Step 1: Replace marketing.ts entirely**

```ts
export const marketingNav = {
  brand: "honeydew",
  links: [
    { label: "Features", href: "#features" },
    { label: "Story", href: "#story" },
    { label: "Pricing", href: "#pricing" },
  ],
  signInLabel: "Sign in",
  signInHref: "/login",
  ctaLabel: "Get started",
  ctaHref: "/signup",
} as const;

export const hero = {
  headline: "Finally, a honey-do list worth keeping.",
  subhead:
    "Honeydew tracks your tasks and maintenance schedules — but it's building something bigger: a living record of your home that stays with the house when you move on.",
  cta: { label: "Get started", href: "/signup" },
} as const;

export const featureTriad = [
  {
    icon: "ClipboardList" as const,
    title: "Do",
    body: "Your honey-do list, elevated. Tasks, maintenance schedules, and reminders — all in one place.",
  },
  {
    icon: "BookOpen" as const,
    title: "Know",
    body: "Every repair, warranty, appliance, and contractor. Your home's memory, growing richer over time.",
  },
  {
    icon: "Home" as const,
    title: "Stays",
    body: "When you move on, the record doesn't go with you — it stays with the house, ready for whoever comes next.",
  },
] as const;

export type FeatureIcon = (typeof featureTriad)[number]["icon"];

export const productStories = [
  {
    title: "Get things done.",
    body: "The honey-do list: tasks, maintenance schedules, seasonal reminders. Honeydew keeps the rhythm of the home so nobody has to be the household manager by default.",
    bullets: ["Shared across all household members", "Adjusts when life gets busy"],
    imagePosition: "right" as const,
  },
  {
    title: "Your home's living encyclopedia.",
    body: "Every repair, every warranty, every appliance manual, every contractor who's ever set foot inside. Honeydew accumulates the history of your home so you always know exactly where things stand.",
    chips: ["Grows over time", "Always with you"],
    imagePosition: "left" as const,
  },
  {
    title: "It stays with the house.",
    body: "When you sell, Honeydew doesn't go with you — it stays. The next owners inherit the full history: maintenance records, warranties, everything. They pick up right where you left off.",
    link: { label: "Learn about home handoffs", href: "#" },
    imagePosition: "right" as const,
  },
] as const;

export const homeAccountSection = {
  headline: "Your home is the account.",
  body: "Invite your household members. One shared home record, always in sync — no matter who moves in or who moves on.",
  members: [
    { initials: "JD", angle: 0 },
    { initials: "SM", angle: 240 },
    { initials: "AK", angle: 120 },
  ],
} as const;

export const pricing = {
  headline: "Simple, honest pricing.",
  subhead: "Start building your home's story for free.",
  tiers: [
    {
      name: "Honeydew",
      tagline: "Essentials for any home.",
      price: "$0",
      features: [
        "Task & maintenance tracking",
        "Document storage (1 GB)",
        "Offline availability",
      ],
      cta: { label: "Get started free", href: "/signup", variant: "outline" as const },
      recommended: false,
    },
    {
      name: "Honeydew Home",
      tagline: "For households that move together.",
      price: "$8",
      priceSuffix: "/mo",
      features: [
        "Up to 6 household members",
        "Full home encyclopedia",
        "Document storage (50 GB)",
        "Home handoff when you sell",
        "Priority support",
      ],
      cta: { label: "Get started", href: "/signup", variant: "filled" as const },
      recommended: true,
    },
  ],
} as const;

export const finalCta = {
  headline: "Get it Honey, Done.",
  subhead: "Start building your home's story today.",
  cta: { label: "Get started free", href: "/signup" },
} as const;

export const footer = {
  brand: "honeydew",
  tagline: "Your home's living encyclopedia.",
  domain: "honeydewdone.app",
  columns: [
    {
      title: "Product",
      links: [
        { label: "Features", href: "#features" },
        { label: "Pricing", href: "#pricing" },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Privacy", href: "/legal/privacy" },
        { label: "Terms", href: "/legal/terms" },
      ],
    },
    {
      title: "Connect",
      links: [
        { label: "Support", href: "mailto:support@honeydewdone.app" },
        { label: "Contact", href: "mailto:hello@honeydewdone.app" },
      ],
    },
  ],
  copyright: "© 2026 honeydew",
} as const;
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/data/marketing.ts
git commit -m "feat: rewrite marketing copy — living encyclopedia narrative"
```

---

### Task 9: Rewrite MarketingNav — slim solid bar

Replace the floating glass pill nav with a slim full-width sticky bar using Kodama Card token.

**Files:**
- Modify: `apps/web/src/components/marketing/marketing-nav.tsx`

- [ ] **Step 1: Rewrite marketing-nav.tsx**

```tsx
import Link from "next/link";
import { marketingNav } from "@/data/marketing";

export function MarketingNav() {
  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-card">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="font-serif text-lg font-semibold text-foreground tracking-tight"
        >
          {marketingNav.brand}
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {marketingNav.links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <Link
            href={marketingNav.signInHref}
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {marketingNav.signInLabel}
          </Link>
          <Link
            href={marketingNav.ctaHref}
            className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            {marketingNav.ctaLabel}
          </Link>
        </div>
      </div>
    </nav>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/marketing/marketing-nav.tsx
git commit -m "feat: replace floating glass pill nav with slim solid bar"
```

---

### Task 10: Rewrite Hero — editorial two-column layout

Replace the centered, mesh-gradient, device-mockup hero with a warm two-column editorial layout. The right column uses a bespoke CSS illustration of warm layered shapes.

**Files:**
- Modify: `apps/web/src/components/marketing/hero.tsx`

- [ ] **Step 1: Rewrite hero.tsx**

```tsx
import Link from "next/link";
import { hero } from "@/data/marketing";

export function Hero() {
  return (
    <section className="bg-background py-24 lg:py-32">
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-16 lg:grid-cols-2">
          {/* Left: text */}
          <div>
            <h1 className="font-serif text-5xl font-semibold leading-tight tracking-tight text-foreground lg:text-6xl">
              {hero.headline}
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
              {hero.subhead}
            </p>
            <div className="mt-10">
              <Link
                href={hero.cta.href}
                className="inline-block rounded-full bg-primary px-8 py-4 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                {hero.cta.label}
              </Link>
            </div>
          </div>

          {/* Right: warm editorial illustration */}
          <div className="relative flex items-center justify-center lg:justify-end" aria-hidden>
            <HeroIllustration />
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroIllustration() {
  return (
    <div className="relative h-80 w-80 lg:h-96 lg:w-96">
      {/* Warm background glow */}
      <div className="absolute inset-0 rounded-3xl bg-secondary opacity-80" />

      {/* Layered parchment pages — depth illusion */}
      <div
        className="absolute inset-4 rounded-2xl bg-card shadow-md"
        style={{ transform: "rotate(-6deg)" }}
      />
      <div
        className="absolute inset-4 rounded-2xl bg-card shadow-md"
        style={{ transform: "rotate(-3deg)" }}
      />

      {/* Top page — the home record */}
      <div className="absolute inset-4 rounded-2xl bg-popover shadow-lg flex flex-col gap-3 p-6">
        <div className="h-2 w-1/3 rounded bg-border" />
        <div className="h-1.5 w-2/3 rounded bg-muted" />
        <div className="h-1.5 w-1/2 rounded bg-muted" />
        <div className="mt-2 h-px w-full bg-border" />
        <div className="h-1.5 w-3/4 rounded bg-muted" />
        <div className="h-1.5 w-2/3 rounded bg-muted" />
        <div className="h-1.5 w-1/2 rounded bg-muted" />
        <div className="mt-auto flex items-center gap-2">
          <div className="h-5 w-5 rounded-full bg-primary/30" />
          <div className="h-1.5 w-16 rounded bg-muted" />
        </div>
      </div>

      {/* Accent dot — sage primary */}
      <div className="absolute right-6 top-6 h-3 w-3 rounded-full bg-primary" />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/marketing/hero.tsx
git commit -m "feat: rewrite hero — editorial two-column layout with warm illustration"
```

---

### Task 11: Rewrite FeatureTriad — Do/Know/Stays with shadcn Card

Replace Material Icons and generic copy with Do/Know/Stays pillars. Use Lucide icons, shadcn Card.

**Files:**
- Modify: `apps/web/src/components/marketing/feature-triad.tsx`

- [ ] **Step 1: Rewrite feature-triad.tsx**

```tsx
import { BookOpen, ClipboardList, Home } from "lucide-react";
import { Card, CardContent } from "@honeydew/ui";
import { type FeatureIcon, featureTriad } from "@/data/marketing";

const ICONS: Record<FeatureIcon, React.ComponentType<{ className?: string }>> = {
  ClipboardList,
  BookOpen,
  Home,
};

export function FeatureTriad() {
  return (
    <section id="features" className="bg-secondary py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {featureTriad.map((feature) => {
            const Icon = ICONS[feature.icon];
            return (
              <Card key={feature.title} className="border-border bg-card shadow-sm">
                <CardContent className="p-6">
                  <Icon className="mb-4 h-7 w-7 text-primary" />
                  <h3 className="font-serif text-xl font-semibold text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {feature.body}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/marketing/feature-triad.tsx
git commit -m "feat: rewrite FeatureTriad — Do/Know/Stays pillars with shadcn Card"
```

---

### Task 12: Rewrite ProductStory — warm Cards, new arc

Replace glassmorphism app panels with warm Card surfaces. Content follows the Do → Know → Stays arc. Remove Aether glow classes.

**Files:**
- Modify: `apps/web/src/components/marketing/product-story.tsx`

- [ ] **Step 1: Read the current product-story.tsx to understand its structure**

```bash
cat apps/web/src/components/marketing/product-story.tsx
```

- [ ] **Step 2: Rewrite product-story.tsx**

The new component accepts `story` from `productStories` data (which now omits `image` and `glow`). The app panel is a warm Card mockup instead of a glassmorphic image.

```tsx
import { Card, CardContent } from "@honeydew/ui";
import { productStories } from "@/data/marketing";

type ProductStory = (typeof productStories)[number];

export function ProductStorySection() {
  return (
    <section id="story" className="py-8">
      {productStories.map((story, i) => (
        <ProductStory key={story.title} story={story} index={i} />
      ))}
    </section>
  );
}

function ProductStory({ story, index }: { story: ProductStory; index: number }) {
  const isImageLeft = story.imagePosition === "left";

  return (
    <div className={`mx-auto max-w-6xl px-6 py-16 lg:py-24`}>
      <div
        className={`grid grid-cols-1 items-center gap-12 lg:grid-cols-2 ${
          isImageLeft ? "" : "lg:[&>*:first-child]:order-2"
        }`}
      >
        {/* App panel mockup */}
        <div className={isImageLeft ? "" : "lg:order-2"}>
          <StoryPanel index={index} />
        </div>

        {/* Text */}
        <div className={isImageLeft ? "lg:order-2" : ""}>
          <h2 className="font-serif text-3xl font-semibold leading-tight text-foreground lg:text-4xl">
            {story.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">{story.body}</p>

          {"bullets" in story && story.bullets && (
            <ul className="mt-6 space-y-2">
              {story.bullets.map((b) => (
                <li key={b} className="flex items-center gap-3 text-sm text-foreground">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  {b}
                </li>
              ))}
            </ul>
          )}

          {"chips" in story && story.chips && (
            <div className="mt-6 flex flex-wrap gap-2">
              {story.chips.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-border bg-card px-3 py-1 text-xs text-foreground"
                >
                  {c}
                </span>
              ))}
            </div>
          )}

          {"link" in story && story.link && (
            <a
              href={story.link.href}
              className="mt-6 inline-block text-sm text-primary underline underline-offset-4 hover:opacity-80"
            >
              {story.link.label} →
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function StoryPanel({ index }: { index: number }) {
  const panels = [
    /* Panel 0 — Do: task list */
    <Card key={0} className="border-border bg-card shadow-md">
      <CardContent className="p-6 space-y-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Today</p>
        {["Fix fence latch", "Replace HVAC filter", "Call plumber"].map((t) => (
          <div key={t} className="flex items-center gap-3">
            <span className="h-4 w-4 shrink-0 rounded border border-border" />
            <span className="text-sm text-foreground">{t}</span>
          </div>
        ))}
        <div className="pt-2 flex items-center gap-3 opacity-40">
          <span className="h-4 w-4 shrink-0 rounded border border-border bg-primary" />
          <span className="text-sm text-foreground line-through">Schedule chimney sweep</span>
        </div>
      </CardContent>
    </Card>,

    /* Panel 1 — Know: home record */
    <Card key={1} className="border-border bg-card shadow-md">
      <CardContent className="p-6 space-y-3">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Home Record</p>
        {[
          { label: "Water heater", detail: "Installed Jun 2019 · Bradford White" },
          { label: "HVAC system", detail: "Serviced Oct 2025 · Lennox" },
          { label: "Roof", detail: "Replaced 2021 · 30yr shingle" },
        ].map((item) => (
          <div key={item.label} className="border-b border-border pb-2 last:border-0 last:pb-0">
            <p className="text-sm font-semibold text-foreground">{item.label}</p>
            <p className="text-xs text-muted-foreground">{item.detail}</p>
          </div>
        ))}
      </CardContent>
    </Card>,

    /* Panel 2 — Stays: handoff */
    <Card key={2} className="border-border bg-card shadow-md">
      <CardContent className="p-6 space-y-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Home Handoff</p>
        <div className="rounded-lg bg-secondary p-4 text-center">
          <p className="text-sm font-semibold text-foreground">123 Maple Street</p>
          <p className="text-xs text-muted-foreground mt-1">4 years of records · 82 items</p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-border p-3">
          <div className="h-8 w-8 shrink-0 rounded-full bg-primary/20 flex items-center justify-center">
            <span className="text-xs font-semibold text-primary">NE</span>
          </div>
          <div>
            <p className="text-xs font-semibold text-foreground">New owner invited</p>
            <p className="text-xs text-muted-foreground">Full access transferred</p>
          </div>
        </div>
      </CardContent>
    </Card>,
  ];

  return panels[index] ?? panels[0];
}
```

- [ ] **Step 3: Update apps/web/src/app/(marketing)/page.tsx to use ProductStorySection instead of multiple ProductStory instances**

Read the current page.tsx first:
```bash
cat apps/web/src/app/\(marketing\)/page.tsx
```

Replace the import and usage of the old ProductStory component with `ProductStorySection`.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/marketing/product-story.tsx apps/web/src/app/\(marketing\)/page.tsx
git commit -m "feat: rewrite ProductStory — warm Card panels, Do/Know/Stays arc"
```

---

### Task 13: Reskin HomeAccountSection

Update token classes to Kodama. Remove any Aether-specific classes.

**Files:**
- Modify: `apps/web/src/components/marketing/home-account-section.tsx`

- [ ] **Step 1: Read the current file**

```bash
cat apps/web/src/components/marketing/home-account-section.tsx
```

- [ ] **Step 2: Replace Aether token classes**

Key replacements:
- `bg-aether-*` → `bg-secondary` or `bg-card`
- `text-aether-text` → `text-foreground`
- `text-aether-text-muted` → `text-muted-foreground`
- `border-aether-*` → `border-border`
- `text-aether-forest` → `text-foreground`
- Avatar tone colors: replace `tone: "mint"` / `tone: "peach"` / `tone: "sky"` with single `bg-primary/20 text-primary` for all avatars
- The center HomePulse node: replace with a small `bg-primary` dot or House icon

Remove the `tone` property from `homeAccountSection.members` data in marketing.ts (already done in Task 8 — the new data just has `initials` and `angle`).

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/marketing/home-account-section.tsx
git commit -m "feat: reskin HomeAccountSection with Kodama Grove tokens"
```

---

### Task 14: Reskin Pricing

Replace glass card surfaces with warm shadcn Card. Use `primary` for the recommended tier highlight.

**Files:**
- Modify: `apps/web/src/components/marketing/pricing.tsx`

- [ ] **Step 1: Read the current file**

```bash
cat apps/web/src/components/marketing/pricing.tsx
```

- [ ] **Step 2: Rewrite pricing.tsx**

Key changes:
- Replace hand-rolled glass cards with shadcn `Card` + `CardHeader` + `CardContent`
- Recommended tier: `bg-primary text-primary-foreground` instead of glass + mint highlight
- Non-recommended tier: `bg-card border-border`
- Remove all `aether-*` and `glass-surface` classes
- Use `font-serif` for price display, `font-sans` for features

```tsx
import { Card, CardContent, CardHeader } from "@honeydew/ui";
import Link from "next/link";
import { Check } from "lucide-react";
import { pricing } from "@/data/marketing";

export function Pricing() {
  return (
    <section id="pricing" className="bg-background py-24">
      <div className="mx-auto max-w-4xl px-6 text-center">
        <h2 className="font-serif text-4xl font-semibold text-foreground">{pricing.headline}</h2>
        <p className="mt-3 text-muted-foreground">{pricing.subhead}</p>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
          {pricing.tiers.map((tier) => (
            <Card
              key={tier.name}
              className={tier.recommended
                ? "border-primary bg-primary text-primary-foreground shadow-lg"
                : "border-border bg-card shadow-sm"
              }
            >
              <CardHeader className="pb-4 pt-6 px-6">
                <p className={`text-xs font-semibold uppercase tracking-wide ${tier.recommended ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                  {tier.recommended ? "Most popular" : "Free"}
                </p>
                <h3 className={`font-serif text-xl font-semibold ${tier.recommended ? "text-primary-foreground" : "text-foreground"}`}>
                  {tier.name}
                </h3>
                <div className="flex items-baseline gap-1 mt-2">
                  <span className={`font-serif text-4xl font-semibold ${tier.recommended ? "text-primary-foreground" : "text-foreground"}`}>
                    {tier.price}
                  </span>
                  {"priceSuffix" in tier && (
                    <span className={`text-sm ${tier.recommended ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                      {tier.priceSuffix}
                    </span>
                  )}
                </div>
                <p className={`text-sm mt-1 ${tier.recommended ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                  {tier.tagline}
                </p>
              </CardHeader>
              <CardContent className="px-6 pb-6">
                <ul className="space-y-3 mb-6">
                  {tier.features.map((f) => (
                    <li key={f} className={`flex items-center gap-2 text-sm ${tier.recommended ? "text-primary-foreground" : "text-foreground"}`}>
                      <Check className={`h-4 w-4 shrink-0 ${tier.recommended ? "text-primary-foreground" : "text-primary"}`} />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href={tier.cta.href}
                  className={`block w-full rounded-full py-3 text-center text-sm font-semibold transition-opacity hover:opacity-90 ${
                    tier.recommended
                      ? "bg-primary-foreground text-primary"
                      : "bg-primary text-primary-foreground"
                  }`}
                >
                  {tier.cta.label}
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/marketing/pricing.tsx
git commit -m "feat: reskin Pricing with shadcn Card and Kodama tokens"
```

---

### Task 15: Rewrite FinalCta — "Get it Honey, Done."

**Files:**
- Modify: `apps/web/src/components/marketing/final-cta.tsx`

- [ ] **Step 1: Rewrite final-cta.tsx**

```tsx
import Link from "next/link";
import { finalCta } from "@/data/marketing";

export function FinalCta() {
  return (
    <section className="bg-secondary py-32">
      <div className="mx-auto max-w-3xl px-6 text-center">
        <h2 className="font-serif text-5xl font-semibold leading-tight text-foreground lg:text-6xl">
          {finalCta.headline}
        </h2>
        <p className="mt-6 text-lg text-muted-foreground">{finalCta.subhead}</p>
        <div className="mt-10">
          <Link
            href={finalCta.cta.href}
            className="inline-block rounded-full bg-primary px-10 py-4 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            {finalCta.cta.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/marketing/final-cta.tsx
git commit -m "feat: rewrite FinalCta — Get it Honey Done CTA section"
```

---

### Task 16: Reskin MarketingFooter

Update all Aether token classes to Kodama equivalents. Update copy from marketing.ts.

**Files:**
- Modify: `apps/web/src/components/marketing/marketing-footer.tsx`

- [ ] **Step 1: Read the current file**

```bash
cat apps/web/src/components/marketing/marketing-footer.tsx
```

- [ ] **Step 2: Rewrite marketing-footer.tsx**

```tsx
import Link from "next/link";
import { footer } from "@/data/marketing";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <p className="font-serif text-lg font-semibold text-foreground">{footer.brand}</p>
            <p className="mt-2 text-sm text-muted-foreground">{footer.tagline}</p>
            <p className="mt-1 text-xs text-muted-foreground/60">{footer.domain}</p>
          </div>

          {/* Link columns */}
          {footer.columns.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {col.title}
              </p>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 border-t border-border pt-6 text-center">
          <p className="text-xs text-muted-foreground">{footer.copyright}</p>
        </div>
      </div>
    </footer>
  );
}
```

- [ ] **Step 3: Final typecheck — verify no aether-* classes remain anywhere**

```bash
bun typecheck
grep -r "aether-" apps/web/src --include="*.tsx" --include="*.ts" -l
```

Expected: typecheck passes. The grep should return no files (all aether-* classes removed).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/marketing/marketing-footer.tsx
git commit -m "feat: reskin MarketingFooter with Kodama tokens"
```

---

### Task 17: Delete dead marketing/home-pulse.tsx

After Tasks 9 and 10 rewrote `marketing-nav.tsx` and `hero.tsx`, the local `apps/web/src/components/marketing/home-pulse.tsx` is no longer imported anywhere in the marketing folder. The canonical `HomePulse` lives in `@honeydew/ui`. Delete the local copy.

**Files:**
- Delete: `apps/web/src/components/marketing/home-pulse.tsx`

- [ ] **Step 1: Confirm nothing still imports the local home-pulse**

```bash
grep -r "from.*./home-pulse" apps/web/src/components/marketing/ --include="*.tsx"
```

Expected: no results. If anything still imports it, fix that component first.

- [ ] **Step 2: Delete the file**

```bash
rm apps/web/src/components/marketing/home-pulse.tsx
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore: remove unused local marketing/home-pulse.tsx"
```

---

## Final Verification

- [ ] **Start the dev server and do a visual pass**

```bash
cd apps/web && bun dev
```

Check in browser:
1. Landing page at `/` — fonts loaded (Merriweather body, Source Serif 4 headings), warm sandy palette, no Aether green/mint
2. Dashboard at `/dashboard` — Card sections, no HomePulse except sync indicator
3. Sidebar — no HomePulse in identity bar, correct active states
4. No browser console errors about missing CSS classes or fonts

- [ ] **Verify no stale references remain**

```bash
grep -r "aether-\|glass-surface\|mesh-gradient\|mesh-wash\|whisper-lift\|soft-float\|quiet-shadow\|atmospheric-drop\|tight-tracking\|MaterialIcon\|from.*./home-pulse" apps/web/src --include="*.tsx" --include="*.ts"
```

Expected: zero results.

- [ ] **Final commit**

```bash
git add -A
git commit -m "feat: Kodama Grove redesign complete — homepage, dashboard, messaging"
```
