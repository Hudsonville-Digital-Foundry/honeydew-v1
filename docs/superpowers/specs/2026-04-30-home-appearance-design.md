# Home appearance: photos, icons, and a real image editor

## Context

Homes today render as text-only rows in the home switcher and the new HomesSection on `/household`. The user has asked for two related improvements:

- **#5** Each home should have a visual identity — either an uploaded photo or one of a small set of bundled icons (suburban house, townhouse, apartment building, empty lot, etc.).
- **#6** When uploading a non-square photo (for a home or for the user avatar), open an editor that lets the user crop to 1:1, ideally with the polish of a real editor (the user referenced pqina/Doka, which is paid).

The existing avatar upload (`/v1/uploads/avatar`) stores whatever the user uploads with no cropping — non-square images get visually clipped at render time via CSS `object-cover`. This spec replaces that with a proper editor used in both flows.

## Decisions

| Question | Decision |
|---|---|
| Where home photos/icons appear | Home switcher + HomesSection on `/household` only (for now) |
| Photo *or* icon | One field — uploading a photo clears the icon, picking an icon clears the photo |
| Icon set | Lucide for v1: `Home`, `Building`, `Building2`, `Hotel`, `Warehouse`, `TreePine` (six options covering single-family, townhouse, apartment, condo, mobile/manufactured, lot) |
| Aspect ratio | Square (1:1) only |
| Editor library | [`filerobot-image-editor`](https://github.com/scaleflex/filerobot-image-editor) — MIT, full editor (crop locked to 1:1, rotate, flip, brightness/contrast/saturation, filters) |
| Storage | Same `FILES` R2 bucket; new `home-images/{homeId}` key |

## Schema

Add two columns to `homes`:

```ts
iconKey: text("icon_key"),                      // e.g. "house", "townhouse"
imageUrl: text("image_url"),                    // canonical api-worker URL
```

Mutually exclusive at the application level (not the DB level — keeps the schema simple). The PATCH endpoint and the upload endpoint each clear the other.

Default for new homes: `iconKey = "house"`. (Could mirror `HomeTypeEnum` later — out of scope for v1; a single default is fine.)

## API

### Upload — `POST /v1/uploads/home-image/:homeId`

- Owner role required (`requireOwner`)
- Mirror the avatar pipeline: form-data with `file`, validate via `validateUpload` (mime allowlist + magic bytes), 5 MB cap (larger than avatars since these are photos)
- Store at `home-images/{homeId}` in R2
- Update `homes` row: set `imageUrl` to the canonical URL, clear `iconKey`
- Returns `{ url }`

### Stream — `GET /v1/uploads/home-image/:homeId`

- Public read by `homeId` (same threat model as avatars — URL contains the unguessable home id)

### Delete — `DELETE /v1/uploads/home-image/:homeId`

- Owner role required
- Removes the R2 object and clears `imageUrl` on the homes row (icon falls back to default)

### Patch — extend `UpdateHomeSchema` and `PATCH /v1/homes/:homeId`

- Accept optional `iconKey: z.string()` (validate against the bundled set)
- When `iconKey` is set in the patch, clear `imageUrl` (and best-effort delete the R2 object)

## Components

### `<ImageEditDialog>` (new — `apps/web/src/components/image-edit-dialog.tsx`)

Wraps `filerobot-image-editor` in a shadcn Dialog. Props:

```ts
{
  open: boolean
  onOpenChange: (open: boolean) => void
  source: File | string                 // File from <input> or URL of existing image
  aspectRatio?: number                  // default 1
  onSave: (blob: Blob) => void | Promise<void>
}
```

Configures filerobot to:
- Lock crop to 1:1
- Show tabs: Adjust, Crop, Filters, Finetune
- Output JPEG at quality 0.9
- Disable annotation/text/draw tabs (out of scope, keeps the surface focused)

Used by:
- The existing `/profile` avatar upload (replaces the raw `apiClient.upload` flow; the dialog opens on file select, save returns a cropped Blob, then the existing upload proceeds)
- The new `<HomeAppearancePicker>` (below)
- The onboarding profile step (same swap as `/profile`)

### `<HomeAppearancePicker>` (new — `apps/web/src/app/(app)/household/_components/home-appearance-picker.tsx`)

Inline picker shown when a user clicks an "Edit appearance" affordance on a home row in HomesSection (a small image/icon thumbnail with a pencil hover overlay). Renders:

- A 6-tile grid of icon options (Lucide icons in muted backgrounds; the currently-selected one highlighted)
- An "Upload photo" tile that opens a file picker; on selection, opens `<ImageEditDialog>`; on save, posts to `/v1/uploads/home-image/:homeId` and patches the home row optimistically
- A "Remove photo" link when one is set

Triggers a PATCH to clear/set `iconKey` when icons are clicked. No "Save" button — it's instant.

### `<HomeAvatar>` (new — `apps/web/src/components/home-avatar.tsx`)

Single render component used in both surfaces. Resolves the home → photo or icon, returns an `<img>` or Lucide `<Icon>` in a rounded square. Props: `home: Home`, `size: number`. Centralizes the iconKey → component lookup so the home switcher and HomesSection always look the same.

### Updates to existing components

- **HomeSwitcher** (`apps/web/src/app/(app)/_components/home-switcher.tsx`) — render `<HomeAvatar>` next to each home row in the dropdown and in the trigger
- **HomesSection** (`apps/web/src/app/(app)/household/_components/homes-section.tsx`) — render `<HomeAvatar>` on each row, with an inline `<HomeAppearancePicker>` toggle
- **`/profile` avatar upload** — open `<ImageEditDialog>` on file select, send the resulting Blob to the avatar endpoint
- **Onboarding profile step** — same swap

## Storage / migration

- Drizzle migration adds `icon_key` and `image_url` columns to `homes` (both nullable text)
- No backfill — existing homes default to `iconKey = "house"` at render time when both fields are null

## Implementation order (3 PRs)

**PR A — Schema + API**
- Add `iconKey`, `imageUrl` to `homes` schema
- Generate migration
- Add `POST /v1/uploads/home-image/:homeId`, `GET /v1/uploads/home-image/:homeId`, `DELETE /v1/uploads/home-image/:homeId`
- Extend `UpdateHomeSchema` and PATCH handler with `iconKey`
- No UI — backend can be tested with curl

**PR B — `<ImageEditDialog>` + wire into existing avatar upload**
- Add `filerobot-image-editor` dependency
- Build `<ImageEditDialog>` component
- Wire into `/profile` and onboarding profile step
- No home-image work yet — purely improves the existing avatar UX

**PR C — Home appearance UI**
- Build `<HomeAvatar>` and `<HomeAppearancePicker>`
- Wire into HomeSwitcher and HomesSection
- Photo upload uses `<ImageEditDialog>` from PR B

Each PR is independently shippable. PR A unblocks B and C, but B can ship even if C is delayed.

## Out of scope / future

- Icon variations beyond the 6 Lucide picks (custom illustrated set)
- Per-room photos (we have a Rooms feature; could grow this later)
- Thumbnails / responsive image sizes (R2 serves the full image; we set a sensible Cache-Control)
- Drag-and-drop file uploads
- Cropping to non-1:1 ratios (e.g. a wide hero on the dashboard)

## Non-goals

- No standalone "media library" — uploads belong to their entity
- No filerobot annotation/text/drawing tabs — too much editor for an avatar/home photo
- No client-side image compression beyond what filerobot does on export
