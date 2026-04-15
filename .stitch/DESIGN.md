# Design System: Honeydew — Aether Mist
**Project ID:** 8727641816260141313
**Source Screen:** Honeydew - The Quiet Operating System (`12b362c7e5b04cd99306deb6e6b4f673`)
**Source Palette:** Aether Mist (`assets/986fa1586df143988be2bc08ad198985`)

---

## 1. Visual Theme & Atmosphere

**Creative North Star: "The Quiet Operating System."**

Honeydew's interface is a digital sanctuary — a glass-walled gallery nestled in a pine forest. It rejects the cluttered density of conventional SaaS in favor of breathable asymmetry, generous negative space, and atmospheric depth. Inspired by the editorial calm of Arc, the precision of Linear, and the tactile authority of high-end print magazines.

**Mood:** Aspirational, serene, intentional. Information feels *placed*, not *pushed*. The home is treated as a soft, sacred space; the UI must reflect that softness.

**Density:** Low. Padding is generous (96px–192px between sections). When in doubt, add 10% more whitespace.

**Aesthetic philosophy:**
- **Tonal Depth over structural lines.** Section boundaries arise from background color shifts and negative space — never from 1px borders.
- **Scale over weight.** Authority comes from large, light-weight typography with tight tracking — never from bold weights.
- **Glass over ink.** Floating elements use frosted glassmorphism atop pastel mesh gradients to create a sense of light moving behind the interface.

---

## 2. Color Palette & Roles

### Foundation
| Descriptive Name | Hex | Functional Role |
|---|---|---|
| **Soft Mist** | `#F4F6F3` | Page canvas; the foundation of every screen |
| **Whisper White** | `#FFFFFF` | Pure surface for elevated cards (`surface-container-lowest`) |
| **Hushed Linen** | `#F2F4F1` | Subtle section grouping (`surface-container-low`) |
| **Quiet Stone** | `#ECEEEB` | General container fill (`surface-container`) |
| **Settled Stone** | `#E7E9E6` | Higher-emphasis container (`surface-container-high`) |

### Brand & Action
| Descriptive Name | Hex | Functional Role |
|---|---|---|
| **Deep Forest** | `#1F3A2E` | Primary CTAs, high-authority moments, grounding text emphasis |
| **Pine Shadow** | `#082419` | Reserved for the deepest authority (rare; modal backdrops) |
| **Honeydew Mint** | `#7FB996` | Signature accent — active states, status pulses, subtle delight |
| **Mint Whisper** | `#B1EDC7` | Selected chips, success containers, soft highlights |

### Atmospheric Mesh (Hero gradient only)
| Descriptive Name | Hex | Role |
|---|---|---|
| **Pale Mint Wash** | `#D6EBD8` | Mesh gradient stop 1 |
| **Pale Peach Wash** | `#FCE4D2` | Mesh gradient stop 2 |
| **Pale Sky Wash** | `#DDE9F2` | Mesh gradient stop 3 |

> The mesh gradient is applied at 20–30% opacity behind a `backdrop-blur-xl` glass surface. It evokes light passing through frosted glass — never a flat color block.

### Text
| Descriptive Name | Hex | Functional Role |
|---|---|---|
| **Almost-Black Forest** | `#0E1410` | Primary text — sophisticated near-black with a hint of green |
| **Muted Slate** | `#5C6B62` | Secondary text, labels, captions |
| **Ghost Outline** | `#C2C8C2` | Outline-variant — used at 15–20% opacity only |

### Functional
| Descriptive Name | Hex | Role |
|---|---|---|
| **Alarm Red** | `#BA1A1A` | Error states (used minimally) |
| **Soft Alarm** | `#FFDAD6` | Error containers |

> **Rule:** Pure `#000000` is forbidden. All "black" must be **Almost-Black Forest** (`#0E1410`) to preserve the organic mist aesthetic.

---

## 3. Typography Rules

**Single typeface system: Inter** (with optional Geist as substitute for display sizes).

The system communicates hierarchy through **scale and tracking**, never through weight.

### Type scale
| Role | Size | Weight | Tracking | Use |
|---|---|---|---|---|
| **Display LG** | 3.5rem (56px) | Light (300) | `-0.04em` | Hero statements only |
| **Display MD** | 2.75rem (44px) | Light (300) | `-0.035em` | Section anchors |
| **Headline MD** | 1.75rem (28px) | Regular (400) | `-0.02em` | Sub-section titles |
| **Title SM** | 1rem (16px) | Regular (400) | `0` | Card titles, list headers |
| **Body MD** | 0.875rem (14px) | Regular (400) | `0` | Default narrative copy |
| **Label MD** | 0.75rem (12px) | Medium (500) | `+0.02em` | Tags, eyebrows, metadata |

### Tracking philosophy
The **tight negative tracking** on large headlines is non-negotiable. It creates the custom, editorial lockup that distinguishes the brand from generic SaaS. The slight positive tracking on small labels gives them a quiet, technical confidence.

### Weight philosophy
**Bold (700) is forbidden.** If something needs more emphasis, scale it up or shift its color toward Almost-Black Forest. Authority is communicated through size and tone, not thickness.

---

## 4. Component Stylings

### Buttons

**Primary (Anchor):**
- Fill: **Deep Forest** `#1F3A2E`, white text
- Shape: **Pill-shaped** (`rounded-full`)
- Padding: generous horizontal (24–32px), comfortable vertical (12–14px)
- Hover: subtle 1.02× scale, no heavy shadow
- Use: one per section, reserved for the most important action

**Secondary (Glass):**
- Fill: White at 70% opacity with `backdrop-blur-xl`
- Border: 1px Ghost Outline at 20% opacity on top and left edges only (mimics light catching glass)
- Shape: **Pill-shaped**
- Use: alongside Primary, or for navigation

**Tertiary (Whisper):**
- Text only — no fill, no border
- Color: **Almost-Black Forest** with a **Honeydew Mint** hover state
- Use: inline links, "see how it works ↓" style affordances

### Cards & Containers

- **Corner radius:** **Generously rounded** (`rounded-2xl` / 24px) for primary cards; **softly rounded** (`rounded-lg` / 16px) for inner UI elements; **subtly rounded** (`rounded-xl` / 16–20px) for nested groupings.
- **No squared-off edges.** Even tooltips get at least an 8px radius — the home is a soft place.
- **Background:** Whisper White (`#FFFFFF`) for cards that need to "pop" against a Hushed Linen section. Glass cards use `rgba(255, 255, 255, 0.7)` with `backdrop-blur-xl`.
- **No internal dividers.** Use 24px+ vertical whitespace to separate header from content within a card.
- **Layering principle:** Stack surface tokens to imply lift — a Whisper White card on a Hushed Linen section creates depth without a single shadow.

### Inputs & Forms

- **Style:** Ghost. No background fill at rest. A subtle 1px Ghost Outline bottom border at 10% opacity.
- **Focus state:** Bottom border thickens to 2px and shifts to **Honeydew Mint** `#7FB996`. Background remains transparent.
- **No heavy boxes, no drop shadows on focus.** The cursor and the mint underline are enough.
- **Corner radius:** When inputs require a filled style, use Hushed Linen background with `rounded-2xl`.

### Chips & Pills

- **Always pill-shaped** (`rounded-full`).
- **Selected state:** Mint Whisper `#B1EDC7` background with Deep Forest text.
- **Idle state:** Settled Stone `#E7E9E6` background with Almost-Black Forest text.

### Floating Navigation

- **Centered, floating glass pill** at the top of the viewport.
- Construction: `rgba(255, 255, 255, 0.7)` + `backdrop-blur-xl` + 1px Ghost Outline at 20% opacity.
- Sits above content with `position: fixed`, generous margin-top (24–32px).

### The "Home Pulse" (Custom signature component)

- A small **Honeydew Mint** dot with a softly-expanding mint ring animation (opacity 0.4 → 0, 2s ease-out, infinite).
- Used to signal calm, persistent system status — "synced," "all clear," "active."
- Reinforces the "quiet OS" philosophy: the system breathes, it doesn't blink.

### Shadows & Elevation

Three permitted shadow specs only:

| Name | Spec | Use |
|---|---|---|
| **Whisper Lift** | `0 4px 12px rgba(14, 20, 16, 0.04)` | Subtle hover states |
| **Soft Float** | `0 12px 32px rgba(14, 20, 16, 0.05)` | Floating cards, dropdowns |
| **Atmospheric Drop** | `0 24px 64px rgba(14, 20, 16, 0.06)` | Modals, hero device mockups |

> All shadow colors are tinted with Almost-Black Forest — never neutral grey, never pure black. Shadows must feel like ambient light, not like a paper cutout.

---

## 5. Layout Principles

### Whitespace strategy
- **Vertical rhythm between sections:** 96px (mobile) → 128–192px (desktop).
- **Horizontal page padding:** 24px (mobile) → 96px+ (desktop).
- **Component padding:** 24–32px minimum inside cards.
- If a layout feels crowded, **first try removing a container** before shrinking text or padding.

### Grid & alignment
- **No rigid 12-column grids.** Use intentional asymmetry — large headlines aligned left with content offset right, or centered hero blocks with off-axis device mockups.
- **Alternating sides** for storytelling sections: image-left/text-right, then text-left/image-right.
- **Wide left margin** for editorial-style title blocks.

### Width constraints
- **Maximum content width:** 1280px (`max-w-7xl`) for centered marketing layouts.
- **Hero text columns:** 720–840px max width to preserve readability at large display sizes.
- **Body paragraphs:** 65ch maximum.

### Section boundaries (the "No-Line" rule)
Section boundaries are defined exclusively through:
1. **Background color shifts** — moving from Soft Mist to Hushed Linen at 50% opacity, for example.
2. **Generous vertical whitespace** — 96px+ between sections.
3. **Tonal transitions** — never a horizontal rule, never a 1px border.

### Mesh gradient placement
- The pastel mesh gradient (Mint → Peach → Sky) appears **only in the hero**, set as a fixed-position background element at 20–30% opacity. It must always sit beneath a glass surface.
- Subsequent sections may use very subtle tint washes (5–10% opacity) of a single mesh color to suggest continuity without repeating the full gradient.

---

## 6. Do's & Don'ts

### Do
- ✅ Embrace massive whitespace. Add 10% more than feels necessary.
- ✅ Use scale and tracking to communicate hierarchy.
- ✅ Place asymmetric, floating elements that break the rigid grid.
- ✅ Tint every shadow with Almost-Black Forest.
- ✅ Reserve **Honeydew Mint** for moments that should feel alive (active states, system pulses, success).
- ✅ Use Glass surfaces for navigation, modals, and any element that should feel "lifted."

### Don't
- ❌ Use pure black (`#000000`) anywhere — always Almost-Black Forest.
- ❌ Use bold weights (700+). Light and Regular only.
- ❌ Use 1px solid borders to define sections.
- ❌ Use horizontal dividers inside cards or lists.
- ❌ Use sharp 90-degree corners — minimum 8px radius everywhere.
- ❌ Use "SaaS Blue" for links — use Deep Forest with Honeydew Mint hover.
- ❌ Apply the mesh gradient as a flat color block; it must always sit behind glass.
