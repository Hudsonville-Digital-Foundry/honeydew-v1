# Design: src/ Directory Reorganization

## Goal

Move source code from root into a `src/` directory for cleaner project organization.

## Directory Changes

**Move into `src/`:**
- `app/` → `src/app/`
- `components/` → `src/components/`
- `lib/` → `src/lib/`

**Stay at root (unchanged):**
- `public/` — Next.js requirement
- All config files: `next.config.ts`, `tsconfig.json`, `package.json`, `eslint.config.mjs`, `postcss.config.mjs`, `components.json`

## Config Updates

### `tsconfig.json`
- Update `@/*` path alias: `"./*"` → `"./src/*"`
- Update `include` array to cover `src/**` instead of root

### `components.json`
- Update `tailwind.css` path: `"app/globals.css"` → `"src/app/globals.css"`
- Update aliases to point into `src/`: `@/components`, `@/lib/utils`, `@/components/ui`, `@/lib`, `@/hooks`

### `next.config.ts`
- No changes needed; Next.js auto-detects `src/app/`
