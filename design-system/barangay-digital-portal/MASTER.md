# Barangay Digital Portal — Design System (`MASTER.md`)

**Style Direction:** `Accessible & Ethical` + `Minimalism & Swiss Style` + `Bento Box Grid` + `Soft UI Evolution`
**Product Category:** Government / Civic Services Portal (`Next.js App Router + Tailwind CSS v4 + Lucide Icons`)

---

## 1. Visual Identity & Color Tokens (Vibrant Brgy. Melgar A Civic Theme)

| Semantic Token | Value | Role | WCAG Contrast Target |
|---|---|---|---|
| `--color-civic-canvas` | `#F8FAFC` / `#EFF6FF` | Soft airy tinted canvas behind crisp white cards | Neutral base |
| `--color-civic-surface` | `#FFFFFF` | Card, sheet & modal surfaces | Pure surface |
| `--color-civic-royal` | `#1E40AF` / `#1D4ED8` | Mobile bottom nav, active sidebar pills & hero gradients | >= 7:1 white ink |
| `--color-civic-accent` | `#2563EB` / `#0EA5E9` | Primary CTAs, ocean sky accents & active links | >= 4.5:1 on white |
| `--color-civic-emerald` | `#059669` / `#10B981` | Coastal green badges, BHS/RBI highlights & verification | >= 4.5:1 with dark text |
| `--color-civic-gold` | `#FACC15` / `#F59E0B` | Elevated Home seal ring, featured badges & warm highlights | `#0F172A` dark ink |
| `--color-civic-ink` | `#0F172A` | Primary headings & readable body ink | >= 16:1 on white |
| Secondary Body / Muted | `#475569` / `#64748B` | Captions, metadata, placeholders (`slate-600`/`500`) | >= 4.5:1 AA |
| Destructive Accent | `#DC2626` / `#E11D48` | Emergency callout & confirmation actions | >= 4.5:1 with label + icon |

> **Never use:** sub-AA `text-slate-400` on white/light backgrounds, dark-mode inversion, emoji icons in chrome, or color-only status badges.

---

## 2. Typography & Scale

- **Primary Font:** `Plus Jakarta Sans Variable` (`@fontsource-variable/plus-jakarta-sans`), `line-height: 1.5`.
- **Hierarchy:**
  - Hero / Page `h1`: `text-2xl sm:text-3xl font-bold tracking-tight` (`text-wrap: balance`)
  - Section `h2`: `text-base sm:text-lg font-bold tracking-tight`
  - Card Title `h3`: `text-sm sm:text-base font-bold`
  - Body Copy: `text-sm` (`14px`) / `text-base` (`16px` mobile inputs to avoid iOS auto-zoom)
  - Smallest UI Metadata / Badges: `text-xs` (`12px` minimum — avoid `< 12px` outside print layouts)
- **Numeric Discipline:** All KPI counters, Peso (`₱`) totals, OR numbers, dates/times, booking quantities, and phone numbers use `tabular-nums`.

---

## 3. Elevation, Spacing & Surface Geometry

- **Cards & Bento Containers:** `rounded-xl` (`12px`) or `rounded-2xl` (`16px`) for hero/featured surfaces, `border border-slate-200/85`, `shadow-xs` (`hover:border-[#93C5FD] hover:shadow-md`).
- **Spacing Rhythm:** `4px / 8px` multiples (`gap-2` minimum between touch targets; `p-4 sm:p-5` cards; `space-y-6 sm:space-y-8` page stack).
- **Navigation Shell:**
  - Desktop (`>= 768px`): Collapsible fixed-height left sidebar (`w-64` expanded / `w-20` collapsed) with active civic pill + top context header.
  - Mobile (`< 768px`): Compact top header + slide-over drawer (`ModalDialog`) + fixed bottom navigation bar (`<= 5` top-level items, `pb-safe`).

---

## 4. Interaction, Motion & Accessibility Guardrails

- **Touch Targets:** Primary interactive buttons, filters, tabs, and modal controls enforce `>= 44px` (`min-h-11`) or `min-h-9` (`36px+` compact admin controls) with `>= 8px` gaps (`gap-2`) and `touch-action: manipulation`.
- **Shared Motion Tokens:** `--duration-fast: 150ms`, `--duration-normal: 220ms`, `--ease-civic: cubic-bezier(0.22, 1, 0.36, 1)` — honoring `@media (prefers-reduced-motion: reduce)`.
- **Safety & Boundaries:**
  - Native HTML `<dialog>` (`ModalDialog`) + `ConfirmDialog` for every destructive delete/cancel action.
  - Explicit `loading.tsx`, `error.tsx`, and `not-found.tsx` route states.
  - Strict **Sitio** (`BARANGAY_SITIOS`) geographic labels and zero SK references.
