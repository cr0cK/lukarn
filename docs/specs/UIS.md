---
code: UIS
status: draft
version: v1.4
created: 2026-12-04
builds-on: ADM
tracking: '#151'
---

# Lukarn — UIS specification

UIS defines Lukarn's shared React design system based on `shadcn/ui` (Radix UI primitives,
Tailwind CSS v4, `class-variance-authority`, `clsx`, `tailwind-merge`, and `lucide-react`) under
`packages/web/src/components/ui/`. It builds on [ADM](ADM.md) and preserves the shell, theme,
branding, and legacy-engine contracts of [GAL](GAL.md) and [ADM](ADM.md). It replaces ad-hoc
hand-rolled UI primitives in `packages/web/src/components/admin/ui.tsx` and scattered custom
overlay wrappers with one accessible, theme-aware, composable component layer.

## Design tokens and theming (`TOKENS-PALETTE`)

- `.theme-dark` (default class on `<html>` in `packages/web/index.html`) and `.theme-light` remain
  the sole theme switches, toggled pre-paint by `packages/web/public/theme.js` and updated at
  runtime by `packages/web/src/lib/theme.ts`, while the full-screen lightbox retains an isolated
  `.theme-dark` island (`D260815d`).
- Dynamic instance branding continues to inject `--color-accent`, `--color-accent-dim`,
  `--color-accent-soft`, and `--color-accent-ink` on `<html>` via `derivePalette(primaryColor)` in
  `packages/server/src/shell.ts` and `packages/web/src/lib/branding.ts` (`D260813`, `D260813c`).
- Because `IdentitySection` previews candidate brand colours on a nested `<div>` overriding
  `--color-accent*`, semantic brand utilities bind inside `@theme inline` (`--color-primary:
var(--color-accent)`, `--color-primary-hover: var(--color-accent-dim)`, `--color-primary-soft:
var(--color-accent-soft)`, `--color-primary-foreground: var(--color-accent-ink)`, `--color-ring:
var(--color-accent)`), ensuring Tailwind emits runtime `var(--color-accent*)` references that
  inherit nested overrides cleanly. Existing `--color-accent` remains reserved for the instance
  brand colour and is never repurposed for neutral hover fills.
- Static colour tokens are declared in `@theme` (dark defaults) and mirrored across `.theme-dark`
  and `.theme-light` in `packages/web/src/styles.css`:
  - **Surfaces and foregrounds**: `--color-background` (`#0b0b0d` dark / `#f5f5f7` light, equal to
    `--color-ink-900` and `<meta name="theme-color">`), `--color-foreground` (`#e8e8ee` /
    `#14141a`), `--color-card` (`#121215` / `#ffffff`), `--color-card-foreground` (`#e8e8ee` /
    `#14141a`), `--color-popover` (`#17171b` / `#ffffff`), `--color-popover-foreground` (`#e8e8ee` /
    `#14141a`), `--color-secondary` (`#1c1c21` / `#ebebef`), `--color-secondary-foreground`
    (`#e8e8ee` / `#14141a`), `--color-muted` (`#17171b` / `#ebebef`), and `--color-muted-foreground`
    (`#9a9aa6` / `#55555f`, >= 4.5:1 WCAG AA contrast on both `--color-background` and
    `--color-card`).
  - **Borders, inputs, washes, and overlays**: `--color-border` (`#232329` / `#dcdce3`),
    `--color-input` (`#222226` / `#ffffff`), `--color-input-hover` (`#27272c` / `#f4f4f5`),
    `--color-input-border` (`#3a3a42` / `#c8c8d2`), `--color-tint` (`#ffffff0d` / `#0000000d`),
    `--color-tint-strong` (`#ffffff1a` / `#0000001a`), and `--color-scrim` (`#000000b3` /
    `#00000073`), plus surface shadow tokens `--shadow-popover` (`0 12px 32px rgba(0, 0, 0, 0.45)`
    / `0 12px 28px rgba(15, 23, 42, 0.12)`) and `--shadow-dialog` (`0 24px 64px rgba(0, 0, 0,
0.55)` / `0 24px 64px rgba(15, 23, 42, 0.16)`).
  - **Semantic statuses**: `--color-destructive` (`#dc2626` / `#dc2626`), `--color-destructive-hover`
    (`#b91c1c` / `#b91c1c`), `--color-destructive-foreground` (`#ffffff` / `#ffffff`),
    `--color-destructive-soft` (`#ef444424` / `#dc262614`), `--color-destructive-text` (`#f87171` /
    `#b91c1c`), `--color-success-soft` (`#10b98124` / `#05966914`), `--color-success-text`
    (`#34d399` / `#047857`), `--color-warning-soft` (`#f59e0b24` / `#d9770614`), and
    `--color-warning-text` (`#fbbf24` / `#92400e`).
- Contrast pairs guarantee >= 4.5:1 WCAG AA legibility: `--color-foreground`, `--color-card-foreground`,
  `--color-popover-foreground`, `--color-muted-foreground`, `--color-destructive-text`,
  `--color-success-text`, and `--color-warning-text` over `--color-background`, `--color-card`, and
  composited status `-soft` fills on both `--color-background` and `--color-card`; and
  `--color-destructive-foreground` over `--color-destructive` and `--color-destructive-hover`.
  `--color-destructive` is a solid fill paired only with `--color-destructive-foreground`, never
  used as body text.
- For UIS primary controls, `packages/shared/src/branding.ts` keeps `derivePalette` compatible for
  legacy callers and provides contrast-optimal UIS foregrounds (`--color-primary-foreground` and
  `--color-primary-hover-foreground`, choosing `#08080a` vs `#ffffff` by highest WCAG contrast on
  each fill) plus a contrasting focus-ring fallback (`--color-ring-fallback`) whenever a custom
  brand colour falls below 3:1 against the active surface.
- Every literal colour custom property in `packages/web/src/styles.css` uses plain 6-digit or
  8-digit hex values (never `color-mix()` or `oklch()`), and UIS components never use Tailwind
  slash-opacity modifiers (`bg-primary/90`, `bg-destructive/10`) on CSS variables because Tailwind
  v4 compiles them to `color-mix()` (`D260809f`, `D260809i`, `D260813d`).
  `packages/web/tools/legacy-css.ts` enforces this in `findUnloweredDeclarations` by rejecting any
  `color-mix(` occurrence in compiled CSS.
- `packages/web/test/theme.test.ts` enforces exact static-key parity across `@theme`, `.theme-dark`,
  and `.theme-light`, verifies `@theme inline` alias declarations, verifies `--color-background`
  matches `--color-ink-900` and `<meta name="theme-color">`, checks `--color-ink-*` ordering, and
  asserts numerical WCAG contrast >= 4.5:1 across all named semantic text/surface pairs. Existing
  `--color-ink-*` tokens remain declared until every gallery and viewer caller migrates.
- Components under `packages/web/src/components/ui/` never hardcode `zinc-*` or `light:*` colour
  overrides: dark and light appearances derive solely from semantic tokens.

## Typography, geometry, and motion (`TOKENS-PALETTE`)

- Typography uses Geist (`--font-sans`) and Geist Mono (`--font-mono`), preserving the 5% mobile
  type-scale bump below `47.99rem` (`md`).
- Editable inputs (`Input`, `PasswordInput`, `Textarea`, and native selects) maintain a computed
  font size of at least `16px` (`text-base md:text-sm`) below `md` so iOS Safari never auto-zooms
  on focus, while keeping `14px` (`text-sm`) from `md` upwards.
- Corner radii follow one shared scale: `--radius-sm` (`6px`), `--radius-md` (`8px` for buttons,
  inputs, selects, tabs, and dropdown items), `--radius-lg` (`12px` for cards, dialogs, and
  sheets), and `--radius-full` (`9999px` for status badges, switches, and avatars), replacing
  pill-only (`rounded-full`) form and administration action buttons.
- Control heights follow consistent sizing: `36px` (`h-9`, `text-sm font-medium`) for default
  buttons and form inputs, `32px` (`h-8`, `text-sm font-medium`) for compact buttons, `36x36px`
  (`size-9`) and `32x32px` (`size-8`) for icon buttons, and at least `40px` (`h-10`) on mobile
  full-width or stacked sheet actions. Minimum UI text size is `12px` (`text-xs`).
- Overlay, sheet, popover, and toast animations honor `@media (prefers-reduced-motion: reduce)` with
  instant transitions.

## Core form and display primitives (`PRIMITIVES-BUTTONS`, `PRIMITIVES-FORMS`, `PRIMITIVES-FORMS-ERROR`)

- `packages/web/components.json` configures `shadcn/ui` for Tailwind CSS v4 and React 19 with the
  `@/` alias mapped to `packages/web/src/` in `packages/web/tsconfig.json` and
  `packages/web/vite.config.ts`, alongside `packages/web/src/lib/cn.ts` (`clsx` +
  `tailwind-merge`).
- Standard UI icons across `packages/web/src/components/ui/`, admin, settings, and authentication
  screens use `lucide-react` (retaining Lukarn's custom brand mark and gallery-specific icons).
- Tier 1 primitives exported from `packages/web/src/components/ui/`:
  - `Button`: variants `primary`, `secondary`, `outline`, `ghost`, `destructive`, `link`; sizes
    `sm`, `md`, `lg`, `icon`, `icon-sm`. Native `<button>` usage defaults to `type="button"` and
    supports `loading` (rendering an inline spinner while setting `disabled` and
    `aria-busy="true"`) and `disabled`. Slotted `asChild` usage (`@radix-ui/react-slot`) accepts
    a single interactive child element and omits `loading` and native `disabled` attributes.
  - `Badge`: pill badge with variants `default`, `secondary`, `outline`, `success`, `warning`,
    `destructive`.
  - `Input` and `PasswordInput`: text input plus password input with an accessible visibility toggle
    button using `lucide-react` `Eye` / `EyeOff` and a localized `aria-label`.
  - `Textarea`: multiline input matching `Input` surface, border, focus ring, and `aria-invalid`
    styling.
  - `Label`: `@radix-ui/react-label` primitive linked to controls.
  - `Field`, `FieldLabel`, `FieldControl`, `FieldDescription`, `FieldError`: composable form field
    wrapper. `FieldControl` (`@radix-ui/react-slot`) attaches `id` (preserving a caller-supplied ID
    or generating one), `aria-invalid`, and merged `aria-describedby` (combining existing IDs with
    hint and error IDs) directly onto the single focusable control element (`<input>`, `<textarea>`,
    `PasswordInput`'s inner `<input>`, or `Select.Trigger`), and renders validation errors in
    `--color-destructive-text`.
  - `Checkbox`: `@radix-ui/react-checkbox` primitive with `Check` indicator.
  - `Switch`: `@radix-ui/react-switch` primitive using `--color-primary` when checked.
  - `Select`: `@radix-ui/react-select` keyboard-navigable dropdown rendered with popover tokens
    (`role="combobox"` trigger and `role="listbox"` options). Callers with sentinel "all" options
    (such as `CommentsSection`) map a non-empty internal value (e.g. `'__all__'`) to `null` instead
    of passing `value=""` to `Select.Item`, and resettable pickers (such as `SharesSection`'s "Add
    album") use a controlled empty `value={undefined}` + placeholder state so consecutive additions
    reset cleanly.
  - `Card` (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`,
    `CardFooter`).
  - `Separator`: `@radix-ui/react-separator` horizontal and vertical divider.
  - `Skeleton`: muted pulse placeholder that stops animating under `prefers-reduced-motion: reduce`.

## Overlays, navigation, tables, and notifications (`OVERLAYS-DIALOG-SHEET`, `PATTERNS-DATATABLE`, `PATTERNS-EMPTY-LOADING`, `PATTERNS-MOBILE`)

- Tier 2 primitives built on Radix UI (`@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`,
  `@radix-ui/react-dropdown-menu`, `@radix-ui/react-popover`, `@radix-ui/react-tooltip`,
  `@radix-ui/react-tabs`, `@radix-ui/react-toast`):
  - `Dialog`: centered modal with `--color-scrim` backdrop, focus trap, Escape and overlay click
    dismissal, and required accessible title/description.
  - `AlertDialog`: confirmation dialog (`role="alertdialog"`) for destructive or guarded actions.
    Supports controlled `open` / `onOpenChange`, places initial focus on Cancel, treats Escape as
    Cancel when idle, disables backdrop click dismissal, disables duplicate confirm submissions
    while `pending` is true, closes only on success, and keeps an inline actionable error visible on
    failure.
  - `Sheet`: single-stop modal drawer anchored to the right on desktop (`>= md`) and anchored to
    the bottom with safe-area padding on phone (`< md`).
  - `DropdownMenu`: keyboard-navigable menu (`role="menu"`) replacing desktop menu popovers.
  - `Popover`: anchored floating surface for date/expiry pickers and contextual filters.
  - `Tooltip`: hover/focus hint backed by one root `TooltipProvider` in `packages/web/src/App.tsx`.
  - `IconButton`: accessible icon action combining `Button` (`size="icon"` / `icon-sm`) and
    `Tooltip`, preserving `badge`, `ariaLabel`, `active` tone, and `surface: 'default' | 'stage'`
    for gallery top bars and the lightbox chrome (`GAL`).
  - Portaled overlay primitives (`Tooltip`, `DropdownMenu`, `Popover`) accept an optional
    `portalContainer` prop so overlays opened inside `Lightbox`'s `.theme-dark` island portal into
    the dark container (never `document.body` under `.theme-light`) and consume navigation and
    `Escape` keys before `Lightbox`'s `window` keydown listener (`GAL`).
  - `Tabs`: horizontal tab list with clear active state and keyboard arrow navigation.
  - `Table` (`Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`): uniform
    `54px` minimum row heights, `--color-border` hairlines, and `--color-tint` row hover.
  - `Toaster` and `toast`: `@radix-ui/react-toast` notification stack styled strictly with
    Tailwind semantic tokens (zero external runtime stylesheet injection so `legacyCss` processes all
    CSS), supporting `success` and `error` tones with `aria-live` announcement.
- Tier 3 Lukarn composed patterns built solely from Tier 1 and Tier 2 primitives:
  - `PageHeader`: page/section heading with `title`, optional `description`, right-aligned `action`
    slot, and optional mobile section-navigation trigger.
  - `EmptyState`: centered icon badge, concise title, explanatory copy, and optional primary CTA.
  - `ResponsiveDialog`: preserves `open`, `onClose`, `title`, optional rich `description`,
    `maxWidthClass`, `children`, and sticky `footer`. Uses one mounted `Dialog` root and content
    tree styled via responsive CSS (`< md` bottom sheet vs `>= md` centered dialog) so crossing
    `md` never unmounts forms, drops drafts, or loses focus.
  - `AccountMenu`: renders an anchored `DropdownMenu` at `>= md` and a bottom `Sheet` (`Account`
    dialog) below `md`, sharing the account identity header, navigation/sign-out actions, and
    version footer required by `GAL` and E2E tests.
  - `SettingRow`: title and optional description paired with a trailing control, stacking cleanly
    below `md`; includes a disclosure variant (`aria-expanded`, summary value, auto-opening when
    empty, autofocused, or invalid, and participating in section-level form submission) for migrated
    editable settings alongside the always-visible row for toggles and selects.
  - `DataTableShell`: unified list pattern combining a search/filter/action toolbar, `Table` on
    desktop (`>= md`), stacked `Card` list on phone (`< md`), built-in `Skeleton` loading rows,
    and `EmptyState` fallback.

## Migration, retention, and compatibility guarantees

- Adopting `UIS` preserves all existing routes, `ADMIN_TABS` order and slugs, server API
  contracts, authentication and sharing behavior, and bilingual catalogues (`D260812c`).
- All user-facing strings introduced or surfaced by `UIS` primitives (such as close-dialog
  `aria-label`s and password visibility toggles) come from `packages/web/src/lib/i18n/messages-en.ts`
  and `packages/web/src/lib/i18n/messages-fr.ts`, with zero hardcoded UI strings.
- `packages/web/src/components/Sheet.tsx` is explicitly **retained** (scoped to multi-stop gesture
  sheets) for `Lightbox.tsx` (nonmodal caption stop with interactive photo, modal backdrop + focus
  trap at expanded info/comments stop) and `BottomTabs.tsx` (Search sheet), preserving `GAL` touch
  physics and drag behavior.
- Existing `SelectField` and `<select>` callers (`SettingsPage`, `AlbumForm`, `InviteMemberModal`,
  `UserForm`, `UsersSection`, `StorageForm`, `CommentsSection`, `SharesSection`, `ShareModal`) all
  migrate to Radix `Select`, and their Playwright E2E selectors (`settings.spec.ts`,
  `admin.spec.ts`, `share.spec.ts`, `storage.spec.ts`, `accounts.spec.ts`) update in `UIS-P3` to
  open the named combobox and pick the named option.
- Every production build passes `packages/web/tools/legacy-css.ts` (`findUnloweredDeclarations`
  reports zero issues including `color-mix(`) and `pnpm test:e2e` across Chromium desktop and
  WebKit phone (`D260817c`).
- During `UIS-P1` and `UIS-P2`, new primitives live under `packages/web/src/components/ui/next/`
  without altering `packages/web/src/components/ui/index.tsx` or live wrappers. In `UIS-P3`,
  callers switch to `packages/web/src/components/ui/`, `ui/index.tsx` re-exports the new kit, and
  legacy files (`admin/ui.tsx`, `ConfirmDialog.tsx`, `ActionMenu.tsx`, `Toast.tsx`,
  `components/PasswordInput.tsx`, `AdminSectionHeader.tsx`, `ResponsiveDataList.tsx`,
  `ResponsiveSidePanel.tsx`, `SettingsShell.tsx`, and the legacy `Tooltip.tsx` wrapper) are
  deleted.

## Out of scope

- Reorganizing `/admin` navigation, changing `ADMIN_TABS`, or redesigning accounts, roles, and
  share-link workflows (handled by the subsequent Admin, Accounts, and Sharing specification).
- Rewriting the justified virtualized gallery grid (`JustifiedGrid`), full-screen lightbox zoom and
  swipe mechanics (`Lightbox`, `ZoomableImage`, gesture `Sheet.tsx`), or `/diagnostic` (`D260809f`).
- Adding Storybook or a standalone external component documentation site.

## Plans

### UIS-P1: Foundation, semantic tokens, and core form/display primitives

- **Scope**: Configure `shadcn/ui` (`components.json`, `@/` path alias, `cn`), install
  `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, Tier 1 Radix packages, and
  a DOM test dependency (`jsdom` + `@testing-library/react`) in `packages/web`. Declare semantic
  dark/light (`@theme`, `.theme-dark`, `.theme-light`), `@theme inline` brand aliases, status/scrim
  tokens, and iOS `>= 16px` mobile editable input sizing in `packages/web/src/styles.css`. Extend
  `derivePalette` helpers in `packages/shared/src/branding.ts` for UIS contrast-optimal primary
  base/hover foregrounds and focus-ring fallbacks, add `color-mix(` detection to
  `packages/web/tools/legacy-css.ts`, update `packages/web/test/theme.test.ts`, and stage Tier 1
  primitives (`Button`, `Badge`, `Input`, `PasswordInput`, `Textarea`, `Label`, `Field`,
  `Checkbox`, `Switch`, `Select`, `Card`, `Separator`, `Skeleton`) under
  `packages/web/src/components/ui/next/`.
- **Temporary restrictions**: Tier 2 overlay/table primitives and Tier 3 composed patterns are not
  built yet (`UIS-P2`); live pages continue using `ui/index.tsx` and `admin/ui.tsx` until
  `UIS-P3`.
- **Acceptance**:
  - `pnpm --filter @lukarn/web build` succeeds with zero `legacyCss` (`findUnloweredDeclarations`)
    errors, including zero `color-mix(` in compiled CSS.
  - `pnpm verify` passes, including DOM component tests under `packages/web/test/` (`cn`, `Button`
    default `type="button"` / `loading` / `asChild`, `Field` + `FieldControl` accessibility wiring
    on `Input`/`PasswordInput`/`Select.Trigger`, `Select` sentinel/reset behavior, and
    `IdentitySection`-style nested `--color-accent` overrides) and updated
    `packages/web/test/theme.test.ts` (static parity, `@theme inline` aliases, WCAG >= 4.5:1
    numerical contrast assertions).
  - `pnpm test:e2e` passes without regression after global `styles.css` changes.
- **Technical notes**:
  - Verify React 19 peer dependency compatibility and ref forwarding for all installed Tier 1
    `@radix-ui/react-*` packages.
  - Never use `color-mix()` or `oklch()` in custom properties, nor slash opacity modifiers on CSS
    variables (`D260809f`, `D260813d`).
  - Update `packages/web/tsconfig.json` and `packages/web/vite.config.ts` to resolve `@/` to
    `./src`.

### UIS-P2: Overlays, navigation, table primitives, and Lukarn composed patterns

- **Scope**: Install remaining Tier 2 Radix packages (`dialog`, `alert-dialog`, `dropdown-menu`,
  `popover`, `tooltip`, `tabs`, `toast`) with React 19 compatibility check, implement Tier 2
  primitives (`Dialog`, `AlertDialog`, `Sheet`, `DropdownMenu`, `Popover`, `Tooltip`, `IconButton`,
  `Tabs`, `Table`, `Toaster`/`toast`) and Tier 3 composed patterns (`PageHeader`, `EmptyState`,
  `ResponsiveDialog`, `AccountMenu`, `SettingRow`, `DataTableShell`) under
  `packages/web/src/components/ui/next/`, add i18n accessibility labels to `messages-en.ts` /
  `messages-fr.ts`, and mount root `TooltipProvider` + `Toaster` in `packages/web/src/App.tsx`.
- **Temporary restrictions**: Existing pages and admin sections continue using their legacy
  wrappers until `UIS-P3` swaps call sites cleanly.
- **Acceptance**:
  - `pnpm --filter @lukarn/web build` succeeds with zero `legacyCss` errors.
  - `pnpm verify` passes with DOM tests exercising `AlertDialog` (Cancel initial focus, Escape when
    idle, pending lock, error retention), `ResponsiveDialog` (single mounted tree preserving draft
    and focus across `md` resize), `SettingRow` disclosure mode, `DataTableShell`
    loading/empty/desktop/mobile states, `IconButton` + `portalContainer`, and `toast`.
  - `pnpm test:e2e` passes without regression.
- **Technical notes**:
  - Verify React 19 peer compatibility for all newly added Tier 2 `@radix-ui/react-*` packages.
  - Style `@radix-ui/react-toast` strictly with local Tailwind classes using semantic tokens instead
    of importing third-party stylesheet bundles (`D260809f`).

### UIS-P3: Migrate application surfaces to UIS and remove legacy primitives

- **Scope**: Move staged primitives from `components/ui/next/` to `packages/web/src/components/ui/`,
  update `ui/index.tsx`, and migrate all callers across `packages/web/src/pages/` (`LoginPage`,
  `InvitePage`, `PairPage`, `SettingsPage`, `AdminPage`, `AlbumsPage`, `AlbumPage`, `SharePage`),
  `packages/web/src/components/` (`AccountMenu`, `ShareModal`, `DateTimePicker`, `IdentityForm`,
  `DeviceLogin`, `AppTopBar`, `AdminNav`, `LightboxChrome`, `Lightbox` menus/tooltips with dark
  `portalContainer` and key precedence, and all `components/admin/*` sections). Update Playwright
  E2E selectors in `packages/e2e/specs/` (`settings.spec.ts`, `admin.spec.ts`, `share.spec.ts`,
  `storage.spec.ts`, `accounts.spec.ts`) for Radix `Select` comboboxes and `AlertDialog` roles, and
  keep `album.spec.ts` / `version.spec.ts` phone `Account` dialog assertions green. Delete legacy
  files (`admin/ui.tsx`, `ConfirmDialog.tsx`, `ActionMenu.tsx`, `Toast.tsx`,
  `components/PasswordInput.tsx`, `AdminSectionHeader.tsx`, `ResponsiveDataList.tsx`,
  `ResponsiveSidePanel.tsx`, `SettingsShell.tsx`, and legacy `Tooltip.tsx`), while explicitly
  retaining `Sheet.tsx` for `Lightbox` and `BottomTabs`.
- **Temporary restrictions**: None; completes `UIS`.
- **Acceptance**:
  - Zero remaining imports of `components/ui/next`, `components/admin/ui`, `ConfirmDialog`,
    `ActionMenu`, `components/PasswordInput`, or legacy `Toast` across `packages/web/src/`.
  - Zero `zinc-*` or `light:*` colour utility overrides inside `packages/web/src/components/ui/`.
  - `pnpm verify` and `pnpm test:e2e` (Chromium desktop + WebKit phone) pass in full with zero
    skipped tests, including phone `>= 16px` computed input font-size check and viewer dark
    portal/Escape precedence check.
- **Technical notes**:
  - Migrate `LoginPage.tsx` off `components/PasswordInput.tsx` and move gallery icon glyphs
    (`BellIcon`, `CommentIcon`, `InfoIcon`, `KebabIcon`, `StarIcon`) to `lucide-react` or dedicated
    gallery owners before deleting `Tooltip.tsx`.
  - Keep `Lightbox.tsx` two-stop `Sheet.tsx` nonmodal caption interaction and `BottomTabs.tsx`
    Search sheet untouched.
