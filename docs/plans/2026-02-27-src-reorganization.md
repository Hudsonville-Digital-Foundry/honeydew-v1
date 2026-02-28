# src/ Directory Reorganization Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Move `app/`, `components/`, and `lib/` from the project root into a `src/` directory.

**Architecture:** Next.js auto-detects `src/app/` when present. The `@/*` path alias in `tsconfig.json` must be updated to resolve from `./src/*`. The `components.json` shadcn config must be updated to point to the new CSS and alias paths. `public/` and all config files remain at root.

**Tech Stack:** Next.js 16, TypeScript, Tailwind CSS v4, shadcn/ui

---

### Task 1: Move source directories into src/

**Files:**
- Move: `app/` → `src/app/`
- Move: `components/` → `src/components/`
- Move: `lib/` → `src/lib/`

**Step 1: Create src/ and move the directories**

```bash
mkdir src
mv app src/app
mv components src/components
mv lib src/lib
```

**Step 2: Verify the moves**

```bash
ls src/
```

Expected output:
```
app  components  lib
```

**Step 3: Commit**

```bash
git add -A
git commit -m "refactor: move app, components, lib into src/"
```

---

### Task 2: Update tsconfig.json path alias

**Files:**
- Modify: `tsconfig.json`

**Step 1: Update the `@/*` paths alias and include**

In `tsconfig.json`, change the `paths` entry:

```json
"paths": {
  "@/*": ["./src/*"]
}
```

The `include` array currently uses `"**/*.ts"` / `"**/*.tsx"` globs that cover everything from root — these remain correct and don't need changing (they still pick up root config files and `src/**`).

**Step 2: Verify the file looks correct**

```bash
cat tsconfig.json
```

Expected: `"@/*": ["./src/*"]` in the paths section.

**Step 3: Commit**

```bash
git add tsconfig.json
git commit -m "refactor: update @/* alias to resolve from src/"
```

---

### Task 3: Update components.json

**Files:**
- Modify: `components.json`

**Step 1: Update the tailwind CSS path and aliases**

Change `tailwind.css` and all alias paths to include `src/`:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "radix-mira",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/app/globals.css",
    "baseColor": "zinc",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "lucide",
  "rtl": false,
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "menuColor": "default",
  "menuAccent": "subtle",
  "registries": {}
}
```

Note: The `aliases` values use `@/` which already resolves through the updated tsconfig — no change needed there. Only `tailwind.css` needs updating.

**Step 2: Commit**

```bash
git add components.json
git commit -m "refactor: update components.json CSS path for src/ layout"
```

---

### Task 4: Verify the build

**Step 1: Run the Next.js build**

```bash
bun build
```

Expected: Build completes successfully with no errors.

**Step 2: If build fails, check for any remaining root-relative imports**

```bash
grep -r "from \"app/" src/
grep -r "from \"components/" src/
grep -r "from \"lib/" src/
```

Expected: No results (all imports use `@/` alias, which now resolves correctly).

---

### Task 5: Update CLAUDE.md

**Files:**
- Modify: `CLAUDE.md`

**Step 1: Update the architecture section**

Update the "Key structural decisions" section to reflect:
- `src/app/` — Next.js App Router pages and layouts
- `src/components/ui/` — shadcn/ui components
- `src/lib/utils.ts` — `cn()` utility
- `@/*` alias maps to `src/` (not repo root)

**Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: update CLAUDE.md for src/ layout"
```
