# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun dev          # Start development server at localhost:3000
bun build        # Production build
bun start        # Start production server
bun lint         # Run ESLint
```

No test suite is configured in this project.

## Architecture

This is a **Next.js 16 app** (React 19, TypeScript, App Router) serving as a component showcase. The project uses **Tailwind CSS v4** with shadcn/ui components, but notably uses the `radix-mira` style variant (not the default shadcn style).

### Key structural decisions

- **`@/*` path alias** maps to `src/`
- **`src/app/`** — Next.js App Router pages and layouts. `src/app/page.tsx` simply renders `<ComponentExample />` — the entire app is a component demo page.
- **`src/components/ui/`** — shadcn/ui components, customized with the `radix-mira` style. These are NOT standard shadcn components; they use `@base-ui/react` for primitives (e.g., Combobox uses `@base-ui/react` instead of cmdk).
- **`src/components/example.tsx`** — `ExampleWrapper` and `Example` layout helpers for the demo page.
- **`src/lib/utils.ts`** — single `cn()` utility (clsx + tailwind-merge).

### UI library stack

- **`radix-ui`** (Slot, etc.) + **`@base-ui/react`** (Combobox primitive) — two different Radix-family libraries are used
- **`class-variance-authority`** for component variant definitions
- **`lucide-react`** for icons — use `data-icon="inline-start"` / `data-icon="inline-end"` attributes on icon SVGs to get proper spacing inside buttons
- **Tailwind v4** — configured via `@import "tailwindcss"` in globals.css; no `tailwind.config` file; theme tokens defined in `globals.css` using `@theme inline`
- **`shadcn/tailwind.css`** imported for base styles

### Adding shadcn components

```bash
bunx shadcn add <component>
```

The `components.json` config will place UI components in `src/components/ui/` with the `radix-mira` style.

### CSS/theming

Colors use OKLCH values and are defined as CSS variables in `src/app/globals.css`. Dark mode uses the `.dark` class selector (`@custom-variant dark (&:is(.dark *))`). There is no dark mode toggle wired up yet.
