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
- Semantic `shadcn/ui` tokens are declared in `@theme`, `.theme-dark`, and `.theme-light` inside
  `packages/web/src/styles.css`, with exact token parity between `@theme`, `.theme-dark`, and
  `.theme-light` enforced by `packages/web/test/theme.test.ts`:
  - **Surfaces and foregrounds**: `--color-background` (`#0b0b0d` dark / `#f5f5f7` light, matching
    `--color-ink-900` and `<meta name="theme-color">`), `--color-foreground` (`#e8e8ee` / `#14141a`),
    `--color-card` (`#121215` / `#ffffff`), `--color-card-foreground` (`#e8e8ee` / `#14141a`),
    `--color-popover` (`#17171b` / `#ffffff`), `--color-popover-foreground` (`#e8e8ee` /
    `#14141a`), `--color-secondary` (`#1c1c21` / `#ebebef`), `--color-secondary-foreground`
    (`#e8e8ee` / `#14141a`), `--color-muted` (`#17171b` / `#ebebef`), `--color-muted-foreground`
    (`#9a9aa6` / `#55555f`, maintaining at least 4.5:1 WCAG AA contrast on both `--color-background`
    and `--color-card`).
  - **Dynamic brand primary**: `--color-primary` binds to `var(--color-accent)`,
    `--color-primary-hover` binds to `var(--color-accent-dim)`, `--color-primary-soft` binds to
    `var(--color-accent-soft)`, `--color-primary-foreground` binds to `var(--color-accent-ink)`, and
    `--color-ring` binds to `var(--color-accent)`. Existing `--color-accent` remains reserved
    exclusively for the instance brand colour and is never repurposed for neutral hover fills.
  - **Borders, inputs, and neutral washes**: `--color-border` (`#232329` / `#dcdce3`),
    `--color-input` (`#222226` / `#ffffff`), `--color-input-hover` (`#27272c` / `#f4f4f5`),
    `--color-input-border` (`#3a3a42` / `#c8c8d2`), `--color-tint` (`#ffffff0d` / `#0000000d`), and
    `--color-tint-strong` (`#ffffff1a` / `#0000001a`).
  - **Semantic statuses** (all achieving at least 4.5:1 text contrast on dark and light surfaces):
    `--color-destructive` (`#dc2626` / `#dc2626`), `--color-destructive-foreground` (`#ffffff`),
    `--color-destructive-soft` (`#ef444424` / `#dc262614`), `--color-destructive-text` (`#f87171` /
    `#b91c1c`), `--color-success-soft` (`#10b98124` / `#05966914`), `--color-success-text`
    (`#34d399` / `#047857`), `--color-warning-soft` (`#f59e0b24` / `#d9770614`), and
    `--color-warning-text` (`#fbbf24` / `#b45309`).
- Every custom property value in `packages/web/src/styles.css` uses plain 6-digit or 8-digit hex
  values (never `color-mix()` or `oklch()` inside custom properties) so
  `packages/web/tools/legacy-css.ts` lowers the compiled stylesheet cleanly for Chromium 79
  (`D260809f`, `D260809i`, `D260813d`).
- Existing `--color-ink-*` tokens remain declared in `packages/web/src/styles.css` (and verified by
  `packages/web/test/theme.test.ts`) for gallery and lightbox callers outside the migrated surface
  until every caller moves to semantic tokens.
- Components under `packages/web/src/components/ui/` never hardcode `zinc-*` or `light:*` colour
  overrides: dark and light appearances derive solely from semantic tokens.

## Typography, geometry, and motion (`TOKENS-PALETTE`)

- Typography uses Geist (`--font-sans`) and Geist Mono (`--font-mono`), preserving the 5% mobile
  type-scale bump below `47.99rem` (`md`).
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
    `sm`, `md`, `lg`, `icon`, `icon-sm`; supports `asChild` via `@radix-ui/react-slot` and optional
    `loading` prop displaying an inline spinner while setting `disabled` and `aria-busy="true"`.
  - `Badge`: pill badge with variants `default`, `secondary`, `outline`, `success`, `warning`,
    `destructive`.
  - `Input` and `PasswordInput`: text input plus password input with an accessible visibility toggle
    button using `lucide-react` `Eye` / `EyeOff` and a localized `aria-label`.
  - `Textarea`: multiline input matching `Input` surface, border, focus ring, and `aria-invalid`
    styling.
  - `Label`: `@radix-ui/react-label` primitive linked to controls.
  - `Field`, `FieldLabel`, `FieldDescription`, `FieldError`: composable form field wrapper that
    generates stable IDs, wires `aria-invalid` and `aria-describedby` onto the child control, and
    renders validation errors in `--color-destructive-text`.
  - `Checkbox`: `@radix-ui/react-checkbox` primitive with `Check` indicator.
  - `Switch`: `@radix-ui/react-switch` primitive using `--color-primary` when checked.
  - `Select`: `@radix-ui/react-select` keyboard-navigable dropdown rendered with popover tokens.
  - `Card` (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`,
    `CardFooter`).
  - `Separator`: `@radix-ui/react-separator` horizontal and vertical divider.
  - `Skeleton`: muted pulse placeholder that stops animating under `prefers-reduced-motion: reduce`.

## Overlays, navigation, tables, and notifications (`OVERLAYS-DIALOG-SHEET`, `PATTERNS-DATATABLE`, `PATTERNS-EMPTY-LOADING`, `PATTERNS-MOBILE`)

- Tier 2 primitives built on Radix UI (`@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`,
  `@radix-ui/react-dropdown-menu`, `@radix-ui/react-popover`, `@radix-ui/react-tooltip`,
  `@radix-ui/react-tabs`, `@radix-ui/react-toast`):
  - `Dialog`: centered modal with backdrop scrim, focus trap, Escape and overlay click dismissal, and
    required accessible title/description.
  - `AlertDialog`: confirmation dialog for irreversible or destructive actions requiring an explicit
    cancel or confirm selection.
  - `Sheet`: slide-over panel anchored to the right on desktop (`>= md`) and anchored to the bottom
    with safe-area padding on phone (`< md`).
  - `DropdownMenu`: keyboard-navigable menu replacing `ActionMenu` and custom account dropdowns.
  - `Popover`: anchored floating surface for date/expiry pickers and contextual filters.
  - `Tooltip`: hover/focus hint backed by one root `TooltipProvider` in `packages/web/src/App.tsx`.
  - `Tabs`: horizontal tab list with clear active state and keyboard arrow navigation.
  - `Table` (`Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`): uniform row
    heights, `--color-border` hairlines, and `--color-tint` row hover.
  - `Toaster` and `toast`: `@radix-ui/react-toast` notification stack styled strictly with
    Tailwind semantic tokens (zero external runtime stylesheet injection so `legacyCss` processes all
    CSS), supporting `success` and `error` tones with `aria-live` announcement.
- Tier 3 Lukarn composed patterns built solely from Tier 1 and Tier 2 primitives:
  - `PageHeader`: page/section heading with `title`, optional `description`, right-aligned `action`
    slot, and optional mobile section-navigation trigger.
  - `EmptyState`: centered icon badge, concise title, explanatory copy, and optional primary CTA.
  - `ResponsiveDialog`: renders `Dialog` at `>= md` and bottom `Sheet` below `md` with shared
    `title`, `description`, `children`, and `footer` props.
  - `SettingRow`: title and optional description paired with a trailing control, stacking cleanly
    below `md`.
  - `DataTableShell`: unified list pattern combining a search/filter/action toolbar, `Table` on
    desktop (`>= md`), stacked `Card` list on phone (`< md`), built-in `Skeleton` loading rows,
    and `EmptyState` fallback.

## Migration and compatibility guarantees

- Adopting `UIS` preserves all existing routes, `ADMIN_TABS` order and slugs, server API
  contracts, authentication and sharing behavior, and bilingual catalogues (`D260812c`).
- All user-facing strings introduced or surfaced by `UIS` primitives (such as close-dialog
  `aria-label`s and password visibility toggles) come from `packages/web/src/lib/i18n/messages-en.ts`
  and `packages/web/src/lib/i18n/messages-fr.ts`, with zero hardcoded UI strings.
- Every production build passes `packages/web/tools/legacy-css.ts` (`findUnloweredDeclarations`
  reports zero issues) and `pnpm test:e2e` across Chromium desktop and WebKit phone (`D260817c`).
- Once migration finishes, legacy primitive wrappers (`packages/web/src/components/admin/ui.tsx`,
  `ConfirmDialog.tsx`, `ActionMenu.tsx`, `Toast.tsx`, and superseded files in
  `packages/web/src/components/ui/`) are deleted so only one UI primitive layer exists.

## Out of scope

- Reorganizing `/admin` navigation, changing `ADMIN_TABS`, or redesigning accounts, roles, and
  share-link workflows (handled by the subsequent Admin, Accounts, and Sharing specification).
- Rewriting the justified virtualized gallery grid (`JustifiedGrid`), full-screen lightbox zoom and
  swipe mechanics (`Lightbox`, `ZoomableImage`), or `/diagnostic` (`D260809f`).
- Adding Storybook or a standalone external component documentation site.

## Plans

### UIS-P1: Foundation, semantic tokens, and core form/display primitives

- **Scope**: Configure `shadcn/ui` (`components.json`, `@/` path alias, `cn`), install
  `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, and Tier 1 Radix packages,
  declare all semantic dark/light and dynamic brand tokens in `packages/web/src/styles.css`, update
  `packages/web/test/theme.test.ts`, and implement Tier 1 primitives (`Button`, `Badge`, `Input`,
  `PasswordInput`, `Textarea`, `Label`, `Field`, `Checkbox`, `Switch`, `Select`, `Card`,
  `Separator`, `Skeleton`) in `packages/web/src/components/ui/`.
- **Temporary restrictions**: Tier 2 overlay/table primitives and Tier 3 composed patterns are not
  built yet (`UIS-P2`); existing pages and admin sections keep importing legacy wrappers from
  `packages/web/src/components/admin/ui.tsx` until `UIS-P3`.
- **Acceptance**:
  - `pnpm --filter @lukarn/web build` succeeds with zero `legacyCss` (`findUnloweredDeclarations`)
    errors.
  - `pnpm verify` passes, including updated `packages/web/test/theme.test.ts` validating key parity
    and contrast ordering across `@theme`, `.theme-dark`, and `.theme-light`.
  - Unit tests cover `cn`, `Field` accessibility attributes (`aria-invalid`, `aria-describedby`),
    and token parity.
- **Technical notes**:
  - Check React 19 compatibility for all installed `@radix-ui/react-*` packages (no peer-dependency
    warnings or runtime ref errors).
  - Never use `color-mix()` or `oklch()` in CSS variables (`D260809f`, `D260813d`). Keep
    `--color-accent` untouched as the brand variable and map `--color-primary: var(--color-accent)`
    to avoid breaking legacy `bg-accent` callers before `UIS-P3`.
  - Update `packages/web/tsconfig.json` and `packages/web/vite.config.ts` to resolve `@/` to
    `./src`.

### UIS-P2: Overlays, navigation, table primitives, and Lukarn composed patterns

- **Scope**: Install remaining Tier 2 Radix packages and implement `Dialog`, `AlertDialog`, `Sheet`,
  `DropdownMenu`, `Popover`, `Tooltip`, `Tabs`, `Table`, and `Toaster`/`toast` plus Tier 3
  composed patterns (`PageHeader`, `EmptyState`, `ResponsiveDialog`, `SettingRow`,
  `DataTableShell`) and i18n accessibility labels in `messages-en.ts` / `messages-fr.ts`. Mount
  root `TooltipProvider` and `Toaster` in `packages/web/src/App.tsx`.
- **Temporary restrictions**: Existing application pages and admin sections continue using their
  legacy wrappers until `UIS-P3` swaps call sites cleanly.
- **Acceptance**:
  - `pnpm --filter @lukarn/web build` succeeds with zero `legacyCss` warnings or errors.
  - `pnpm verify` passes with component/render tests covering `ResponsiveDialog` desktop vs phone
    modes, `DataTableShell` loading/empty/list states, `AlertDialog`, and `toast`.
  - `pnpm test:e2e` passes without regression.
- **Technical notes**:
  - Style `@radix-ui/react-toast` strictly with local Tailwind classes using semantic tokens instead
    of importing third-party stylesheet bundles (like `sonner`'s injected CSS) that could bypass or
    violate Chromium 79 lowering rules (`D260809f`).
  - Keep `ResponsiveDialog` API compatible with callers migrated in `UIS-P3`.

### UIS-P3: Migrate application surfaces to UIS and remove legacy primitives

- **Scope**: Migrate all consumers across `packages/web/src/pages/` (`LoginPage`, `InvitePage`,
  `PairPage`, `SettingsPage`, `AdminPage`, `AlbumsPage`, `AlbumPage`, `SharePage`) and
  `packages/web/src/components/` (`AccountMenu`, `ShareModal`, `DateTimePicker`, `IdentityForm`,
  `DeviceLogin`, `AppTopBar`, `AdminNav`, and all `components/admin/*` sections) onto
  `packages/web/src/components/ui/`. Remove deprecated legacy primitive files (`admin/ui.tsx`,
  `ConfirmDialog.tsx`, `ActionMenu.tsx`, `Toast.tsx`, `AdminSectionHeader.tsx`,
  `ResponsiveDataList.tsx`, `ResponsiveSidePanel.tsx`, `SettingsShell.tsx`, `Tooltip.tsx` legacy
  wrapper, and `Sheet.tsx` if fully superseded).
- **Temporary restrictions**: None; completes `UIS`.
- **Acceptance**:
  - Zero remaining imports of `components/admin/ui`, `ConfirmDialog`, `ActionMenu`, or legacy
    `Toast` across `packages/web/src/`.
  - Zero `zinc-*` or `light:*` colour utility overrides inside `packages/web/src/components/ui/`.
  - `pnpm verify` and `pnpm test:e2e` (Chromium desktop + WebKit phone) pass in full with zero
    skipped tests.
- **Technical notes**:
  - Preserve accessible roles, button labels, `aria-label`s, and test hooks expected by all specs in
    `packages/e2e/specs/` (`accounts`, `admin`, `member-invitations`, `settings`, `share`,
    `storage`, `comments`).
  - Keep `LightboxChrome` dark-island behavior (`D260815d`) intact while using shared `UIS`
    icon-button/tooltip primitives where appropriate.
