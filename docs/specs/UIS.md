---
code: UIS
status: active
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
  `--color-accent-soft`, and `--color-accent-ink` via `derivePalette(primaryColor)` and
  `paletteProperties(palette)` in `packages/shared/src/branding.ts` (`D260813`, `D260813c`).
  `derivePalette` and `paletteProperties` remain unchanged for legacy callers and tests.
- Alongside them, `packages/shared/src/branding.ts` exports `deriveUisPalette(primary)` and
  `uisPaletteProperties(palette)` returning four UIS dynamic custom properties:
  - `--color-accent-primary-ink`: selects `#08080a` vs `#ffffff` by highest WCAG contrast against
    base `--color-accent` without mutating `--color-accent` itself (achieving >= 4.5:1 for all
    brand colours outside the narrow mid-grey band around `#777777`, where maximum sRGB contrast
    against white is 4.478:1; `#08080a` for `#eb2020`).
  - `--color-accent-dim-ink`: selects `#08080a` vs `#ffffff` by highest WCAG contrast against
    `--color-accent-dim` (`#ffffff` for `#a91717`).
  - `--color-accent-ring-dark`: `--color-accent` when its WCAG contrast against both dark
    `--color-card` (`#121215`) and `--color-background` (`#0b0b0d`) is >= 3:1, otherwise `#e8e8ee`.
  - `--color-accent-ring-light`: `--color-accent` when its WCAG contrast against both light
    `--color-card` (`#ffffff`) and `--color-background` (`#f5f5f7`) is >= 3:1, otherwise `#14141a`.
- `packages/server/src/shell.ts` (and `packages/server/test/shell.test.ts`), `packages/web/index.html`
  (with defaults matching `DEFAULT_PRIMARY_COLOR`), and `packages/web/src/lib/branding.ts`
  (`applyPalette`) emit both `paletteProperties` and `uisPaletteProperties`.
- To avoid stale inherited custom-property computation across nested `IdentitySection` previews and
  `.theme-dark` lightbox islands on `.theme-light` pages:
  - `@theme` declares `--color-ring: #eb2020` (static default so Tailwind generates `--color-ring`
    utilities), while `@theme inline` binds the brand utilities directly to `--color-accent*`
    inputs (`--color-primary: var(--color-accent)`, `--color-primary-hover:
var(--color-accent-dim)`, `--color-primary-soft: var(--color-accent-soft)`,
    `--color-primary-foreground: var(--color-accent-primary-ink)`, `--color-primary-hover-foreground:
var(--color-accent-dim-ink)`).
  - `.theme-dark` (on `<html>` and on Lightbox's dark island) declares `--color-ring:
var(--color-accent-ring-dark)`, and `.theme-light` declares `--color-ring:
var(--color-accent-ring-light)`.
  - `IdentitySection`'s nested preview `<div>` applies the active theme class (`.theme-dark` or
    `.theme-light`) alongside `paletteProperties` + `uisPaletteProperties`, causing `--color-ring`
    and all `--color-primary*` utilities inside the preview to recompute from the candidate colour
    without leaking or falling back to `<html>`'s saved palette.
  - All focus rings (`:focus-visible`, `:focus` fallback, `Button`, `Input`, `Select`, `Switch`,
    `Checkbox`) bind to `--color-ring`. Existing `--color-accent` remains reserved for the instance
    brand colour and is never repurposed for neutral hover fills.
- Because Chromium 79 ignores `:focus-visible` (added in Chromium 86), `packages/web/src/styles.css`
  declares a `:focus` outline fallback using `--color-ring` alongside `:focus:not(:focus-visible)`
  suppression for modern pointer interactions, verified by unit/CSS checks (`D260809f`).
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
- Explicit contrast pairs guaranteed >= 4.5:1 WCAG AA in both themes:
  - `--color-foreground`, `--color-card-foreground`, `--color-muted-foreground`,
    `--color-destructive-text`, `--color-success-text`, and `--color-warning-text` over both
    `--color-background` and `--color-card`.
  - `--color-popover-foreground` over `--color-popover`.
  - Each semantic status text token over its **matching** `-soft` fill composited onto
    `--color-background` and `--color-card` (`--color-destructive-text` over
    `--color-destructive-soft`, `--color-success-text` over `--color-success-soft`,
    `--color-warning-text` over `--color-warning-soft`).
  - `--color-destructive-foreground` over `--color-destructive` and `--color-destructive-hover`.
  - `--color-destructive` is a solid fill paired only with `--color-destructive-foreground`, never
    used as body text.
- Every literal colour custom property in `packages/web/src/styles.css` uses plain 6-digit or
  8-digit hex values (never `color-mix()` or `oklch()`), and UIS components under
  `packages/web/src/components/ui/` never use Tailwind slash-opacity modifiers (`bg-primary/90`,
  `bg-destructive/10`) on CSS variables because Tailwind v4 compiles them to `color-mix()`
  (`D260809f`, `D260809i`, `D260813d`). `packages/web/tools/legacy-css.ts` enforces this in
  `findUnloweredDeclarations` by rejecting any **unguarded** `color-mix(` declaration outside
  `@supports (color:color-mix(...))` progressive-enhancement blocks (preserving Tailwind Preflight
  `::placeholder` and existing unmigrated gallery fallbacks covered by `legacy-css.test.ts`).
- `packages/web/test/theme.test.ts` enforces exact static-key parity across `@theme`, `.theme-dark`,
  and `.theme-light`, verifies `@theme inline` alias declarations and default `--color-accent-*`
  values in `@theme`, verifies `--color-background` matches `--color-ink-900` and `<meta
name="theme-color">`, checks `--color-ink-*` ordering, and asserts numerical WCAG contrast >= 4.5:1
  across all enumerated semantic pairs above. Existing `--color-ink-*` tokens remain declared until
  every gallery and viewer caller migrates.
- Components under `packages/web/src/components/ui/` never hardcode `zinc-*` or `light:*` colour
  overrides: dark and light appearances derive solely from semantic tokens.

## Typography, geometry, and motion (`TOKENS-PALETTE`)

- Typography uses Geist (`--font-sans`) and Geist Mono (`--font-mono`), preserving the 5% mobile
  type-scale bump below `47.99rem` (`md`).
- Editable inputs (`Input`, `PasswordInput`, `Textarea`, and gallery inline editors in
  `CommentsPanel`, `MediaCaption`, `AlbumDescription`, and `SectionHeader`) maintain a computed font
  size of at least `16px` (`text-base md:text-sm`) below `md` so iOS Safari never auto-zooms on
  focus, while keeping `14px` (`text-sm`) from `md` upwards.
- Corner radii follow one shared scale: `--radius-sm` (`6px`), `--radius-md` (`8px` for buttons,
  inputs, selects, tabs, and dropdown items), `--radius-lg` (`12px` for cards, dialogs, and
  sheets), and `--radius-full` (`9999px` for status badges, switches, and avatars), replacing
  pill-only (`rounded-full`) form and administration action buttons.
- Control heights follow consistent sizing: `36px` (`h-9`, `text-sm font-medium`) for default
  buttons and form inputs, `32px` (`h-8`, `text-sm font-medium`) for compact buttons, `36x36px`
  (`size-9`) and `32x32px` (`size-8`) for icon buttons, and at least `40px` (`h-10`) on mobile
  full-width or stacked sheet actions. Minimum UI text size is `12px` (`text-xs`).
- Overlay, sheet, popover, toast, and retained gesture `Sheet.tsx` stop animations honor
  `@media (prefers-reduced-motion: reduce)` with instant transitions (completing stop changes with
  zero transition delay).

## Core form and display primitives (`PRIMITIVES-BUTTONS`, `PRIMITIVES-FORMS`, `PRIMITIVES-FORMS-ERROR`)

- `packages/web/components.json` configures `shadcn/ui` for Tailwind CSS v4 and React 19 with the
  `@/` alias mapped to `packages/web/src/` in `packages/web/tsconfig.json` and
  `packages/web/vite.config.ts`, alongside `packages/web/src/lib/cn.ts` (`clsx` +
  `tailwind-merge`).
- Standard UI icons across `packages/web/src/components/ui/`, admin, settings, and authentication
  screens use `lucide-react` (retaining Lukarn's custom brand mark and gallery-specific icons).
- Tier 1 primitives exported from `packages/web/src/components/ui/`:
  - `Button`: variants `primary`, `secondary`, `outline`, `ghost`, `destructive`, `link`; sizes
    `sm`, `md`, `lg`, `icon`, `icon-sm`. Hover on `primary` switches text foreground to
    `--color-primary-hover-foreground`. Native `<button>` usage defaults to `type="button"` and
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
    of passing `value=""` to `Select.Item`. For controlled-empty resettable pickers (such as
    `SharesSection`'s "Add album"), the `Select` wrapper accepts `value?: string | null` where
    `null` maps to `""` passed to `Select.Root` (resetting cleanly back to `Select.Value`
    placeholder while keeping `Select.Item` values non-empty) and `undefined` remains uncontrolled.
  - `Card` (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`,
    `CardFooter`).
  - `Separator`: `@radix-ui/react-separator` horizontal and vertical divider.
  - `Skeleton`: muted pulse placeholder that stops animating under `prefers-reduced-motion: reduce`.

## Overlays, navigation, tables, and notifications (`OVERLAYS-DIALOG-SHEET`, `PATTERNS-DATATABLE`, `PATTERNS-EMPTY-LOADING`, `PATTERNS-MOBILE`)

- Tier 2 primitives built on Radix UI (`@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`,
  `@radix-ui/react-dropdown-menu`, `@radix-ui/react-popover`, `@radix-ui/react-tooltip`,
  `@radix-ui/react-tabs`, `@radix-ui/react-toast`):
  - `Dialog` (`Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`,
    `DialogFooter`): centered modal with `--color-scrim` backdrop, focus trap, Escape and overlay
    click dismissal, and accessible title; `DialogContent` sets `aria-describedby={undefined}`
    when no `DialogDescription` is rendered.
  - `AlertDialog` and `ConfirmDialog`: exports Radix compound primitives (`AlertDialog`,
    `AlertDialogContent`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogDescription`,
    `AlertDialogFooter`, `AlertDialogAction`, `AlertDialogCancel`) plus a composed `ConfirmDialog`
    (`open`, `onOpenChange`, `title`, `description?`, `children?`, `confirmLabel`, `cancelLabel?`,
    `variant?: 'destructive' | 'primary'`, `pending?`, `busyLabel?`, `confirmDisabled?`, `error?`,
    `onConfirm`). `ConfirmDialog` uses `e.preventDefault()` on `AlertDialogAction` so async
    `onConfirm()` never auto-closes before settling, sets initial focus on Cancel, disables
    backdrop click dismissal, disables both Cancel and `Escape` while `pending` is true (allowing
    Cancel and `Escape` when idle), keeps inline `error` visible for retry/cancel on failure (and
    updates `StorageSection`, `AlbumsSection`, `SharesSection`, and `UsersSection` destructive
    dialogs in `UIS-P3` to surface inline failure errors cleanly), and closes only when controlled
    `open` transitions to `false` on success.
  - `Sheet`: single-stop modal drawer anchored to the right on desktop (`>= md`) and anchored to
    the bottom with safe-area padding on phone (`< md`).
  - `DropdownMenu`: keyboard-navigable menu (`role="menu"` / `role="menuitem"`) replacing
    `ActionMenu` popovers.
  - `Popover`: anchored floating surface for date/expiry pickers and contextual filters.
  - `Tooltip`: compound hover/focus hint (`TooltipProvider`, `Tooltip`, `TooltipTrigger`,
    `TooltipContent`) backed by one root `TooltipProvider` in `packages/web/src/App.tsx`.
  - `IconButton`: accessible icon action combining `Button` and `Tooltip`, preserving the existing
    `Tooltip.tsx` API (`label`, `children`, `active?`, `activeTone?: 'default' | 'gold' | 'accent'`,
    `surface?: 'outline' | 'ghost' | 'stage'` defaulting to `'outline'`, `size?: 'icon' |
'icon-sm'`, `badgeCount?`, `badgeTone?: 'accent' | 'gold' | 'neutral'`, `statusDot?`,
    `tooltipSide?: 'top' | 'bottom'`, `hideTooltip?`, plus `portalContainer?: HTMLElement | null`).
  - Portaled overlay primitives (`TooltipContent`, `DropdownMenuContent`, `PopoverContent`, and
    `IconButton`) accept `portalContainer?: HTMLElement | null` so overlays inside `Lightbox`'s
    `.theme-dark` island portal into the dark container (never `document.body` under
    `.theme-light`). To enforce `GAL`'s exact `Escape` precedence (`open menu` -> `expanded sheet`
    -> `viewer`), `Sheet.tsx`'s capture-phase `Escape` handler yields whenever an open floating
    menu/popover (`[role="menu"]`, `[role="listbox"]`, or open Radix popper) is active, and open
    `DropdownMenuContent` / `PopoverContent` call `e.stopPropagation()` on `Escape`, navigation
    keys (`Arrow*`, `Home`, `End`, `Enter`, `' '`), and single-letter lightbox shortcuts so
    `Lightbox`'s `window` keydown listener never navigates or closes the viewer underneath (`GAL`).
  - Strict `portalContainer` containment: when a caller passes a concrete non-null `HTMLElement` as
    `portalContainer` to a tooltip (`TooltipContent`, or `IconButton` for its tooltip bubble) or
    modal content primitive (`DialogContent`, `AlertDialogContent`, `ui/sheet.tsx` `SheetContent`,
    `ResponsiveDialog`), the settled portaled overlay stays inside that container without
    reparenting to `document.body` or mutating unrelated external page chrome such as `BottomTabs`
    (`z-30`) (portal hosts append inside `portalContainer`, managed overlay layers such as
    `[data-slot="toast-viewport"]` coordinate through the overlay stack, temporary modal
    `aria-hidden` background masking and `body` scroll/pointer locking remain permitted, and `null`
    or `undefined` resolves to `document.body`). With default styling (not overridden by caller
    `style`/`className`), foreground body-portaled modals stay at `>= z-50` above `BottomTabs`, and
    tooltips rendered inside an active modal's overlay parent context (`Dialog`, `AlertDialog`,
    `ui/sheet.tsx` `Sheet`, or `ResponsiveDialog` `children`/`footer`, excluding
    `ResponsiveDialog`'s header `description`) layer above that dialog when default-portaled or
    portaled into a stacking-compatible enclosing/shared container whose ancestor stacking contexts
    are not altered by external stylesheet-only rules. Callers supplying a concrete
    `portalContainer` are responsible for its effective stacking context and containing-block
    geometry (such as avoiding `transform` or `overflow: hidden` when viewport coverage or painting
    above surrounding chrome or an owning dialog is required, as `Lightbox`'s `.theme-dark` island
    does inside its `z-50` viewer).
  - `Tabs`: horizontal tab list with clear active state and keyboard arrow navigation.
  - `Table` (`Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`): uniform
    `54px` minimum row heights, `--color-border` hairlines, and `--color-tint` row hover.
  - `Toaster` and `toast`: `@radix-ui/react-toast` notification stack styled strictly with
    Tailwind semantic tokens (zero external runtime stylesheet injection so `legacyCss` processes all
    CSS). Localizes `Toast.Provider` and `Toast.Viewport` `label` props via `messages-en.ts` /
    `messages-fr.ts`, exports `toast({ title, description?, tone?: 'success' | 'error', duration? })`
    plus `toast.success(title, opts?)` and `toast.error(title, opts?)` shorthands (`duration`
    defaults to `5000ms`), and maps `tone: 'error'` to Radix `type="foreground"` (assertive) and
    `tone: 'success'` to `type="background"` (polite) so Radix's single built-in announcer announces
    each toast once without adding duplicate `aria-live` roles. Anchors `Toast.Viewport` at `fixed
inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 md:inset-x-auto md:right-6
md:bottom-6` so toasts clear `BottomTabs` on phones (`< md`).
- Tier 3 Lukarn composed patterns built solely from Tier 1 and Tier 2 primitives (except
  `AccountMenu` mobile, which retains `components/Sheet.tsx` below `md`):
  - `PageHeader`: page/section heading with `title`, optional `description`, right-aligned `action`
    slot, and optional mobile section-navigation trigger.
  - `EmptyState`: centered icon badge, concise title, explanatory copy, and optional primary CTA.
  - `ResponsiveDialog`: defaults `open = true`, uses `t('common.close')` on its close button, and
    preserves `open`, `onClose`, `title`, optional rich `description`, `maxWidthClass`, `children`,
    and sticky `footer`. Uses one mounted `Dialog` root and content tree styled via responsive CSS
    (`< md` bottom sheet vs `>= md` centered dialog) so crossing `md` never unmounts forms, drops
    drafts, or loses focus.
  - `AccountMenu`: accepts `{ trigger: ReactNode; triggerClassName: string }` and switches via
    `useMediaQuery(PHONE_QUERY)`: renders an anchored `DropdownMenu` at `>= md` and retains the
    bottom gesture `components/Sheet.tsx` (`Account` `role="dialog"` with `role="menu"` /
    `role="menuitem"` items, `Close` grip, and drag-down dismissal) below `md`, sharing the account
    identity header, navigation/sign-out actions, and version footer required by `GAL` and E2E tests.
  - `SettingRow`: accepts `title`, `description?`, `children`, plus optional disclosure props
    (`value?: string`, `phoneOnly?: boolean` defaulting to `true`, `invalid?: boolean`,
    `autoFocus?: boolean`, `defaultOpen?: boolean`). When `value` is omitted, renders an
    always-visible horizontal row (`title` + `description` left, `children` right, stacking cleanly
    below `md`). When `value` is given: below `md` (or all viewports when `phoneOnly={false}`),
    renders a `<button aria-expanded>` trigger showing `value || t('admin.notSet')`; at `>= md`
    when `phoneOnly` is true, renders `children` directly (passthrough for `sm:grid-cols-2` `<Field>`
    grids, with `<FieldLabel className="sr-only md:not-sr-only">` avoiding duplicate labels on
    phone). Callers manage field values and validation in React state (collapsed controls stay
    unmounted); `open` auto-opens and locks open while `invalid` is true, and opens on mount when
    `value === ''`, `defaultOpen`, or `autoFocus` is set.
  - `DataTableShell<T>`: generic data-list pattern (`items: readonly T[]`, `getKey: (item: T) =>
string`, `columns`, `renderMobileCard: (item: T) => ReactNode`, `toolbar?: ReactNode`,
    `loading?: boolean`, `loadingRows?: number`, `emptyState?: ReactNode`) rendering CSS-switched
    `Table` (with skeleton rows while `loading`) at `>= md`, stacked `Card` list (with skeleton
    cards while `loading`) below `md`, and `emptyState` when empty.

## Migration, retention, and compatibility guarantees

- Adopting `UIS` preserves all existing routes, `ADMIN_TABS` order and slugs, server API
  contracts, authentication and sharing behavior, and bilingual catalogues (`D260812c`).
- All user-facing strings introduced or surfaced by `UIS` primitives (such as close-dialog
  `aria-label`s, toast region labels, and password visibility toggles) come from
  `packages/web/src/lib/i18n/messages-en.ts` and `packages/web/src/lib/i18n/messages-fr.ts`, with
  zero hardcoded UI strings.
- `packages/web/src/components/Sheet.tsx` is explicitly **retained** (scoped to touch gesture
  sheets) for `Lightbox.tsx` (nonmodal caption stop with interactive photo, modal backdrop + focus
  trap at expanded info/comments stop), `BottomTabs.tsx` (Search sheet), and `AccountMenu.tsx`
  below `md`, preserving `GAL` touch physics, `Close` grip, `dragDown` assertions, and
  `prefers-reduced-motion` instant stop commitment.
- All `SelectField` and `<select>` callers (`SettingsPage`, `AlbumForm`, `InviteMemberModal`,
  `UserForm`, `UsersSection`, `StorageForm`, `CommentsSection`, `SharesSection`, `ShareModal`)
  migrate to Radix `Select`, and their Playwright E2E selectors (`desktop.spec.ts`,
  `settings.spec.ts`, `admin.spec.ts`, `share.spec.ts`, `storage.spec.ts`, `accounts.spec.ts`)
  update in `UIS-P3` to open the named combobox and pick the named option.
- All remaining non-account `ActionMenu` callers (`TopBar.tsx`, `AdminPage.tsx`, `AlbumPage.tsx`,
  and `Lightbox.tsx` header menus and `SheetActions` overflow menu) migrate to UIS `DropdownMenu`
  preserving `role="menuitem"` (`share.spec.ts`). `Lightbox` header menus/tooltips portal into
  `Lightbox`'s `.theme-dark` `portalContainer`, while `SheetActions`'s overflow menu (rendered inside
  light-themed `Sheet.tsx`) portals to `document.body` while respecting the 3-step `Escape` order
  (`menu -> sheet -> viewer`).
- In `UIS-P3`, `/admin` sections keep their existing `ROW_CLASS` list layouts and `AdminNav` /
  `AdminMenu` navigation shell intact while replacing `Section` with UIS `Card` and swapping all
  inner controls (`Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`, `Badge`,
  `ConfirmDialog`, `ResponsiveDialog`, `SettingRow`). `PageHeader` and `DataTableShell` remain
  exported from `packages/web/src/components/ui/` for the subsequent Admin/Accounts/Sharing spec.
- In `UIS-P3`, `AdminPage.tsx` (including `?oauth=` return messages via `useEffect` +
  `setSearchParams({}, { replace: true })`) and `SettingsPage.tsx` (`ProfileSection`) replace inline
  `<p role="status">` banners and `Notice`/`Notify` callbacks with `toast.success` / `toast.error`
  driven by root `<Toaster />`.
- Every production build passes `packages/web/tools/legacy-css.ts` (`findUnloweredDeclarations`
  reports zero unguarded `color-mix(` or other unlowered declarations) and `pnpm test:e2e` across
  Chromium desktop and WebKit phone (`D260817c`).
- During `UIS-P1` and `UIS-P2`, new primitives live under `packages/web/src/components/ui/next/`
  without altering `packages/web/src/components/ui/index.tsx` or live wrappers. In `UIS-P3`,
  callers switch to `packages/web/src/components/ui/`, `ui/index.tsx` re-exports the new kit, and
  legacy files (`admin/ui.tsx`, `ConfirmDialog.tsx`, `ActionMenu.tsx`, `Toast.tsx`,
  `components/PasswordInput.tsx`, `AppTopBar.tsx`, `LightboxChrome.tsx`, `AdminSectionHeader.tsx`,
  `ResponsiveDataList.tsx`, `ResponsiveSidePanel.tsx`, `SettingsShell.tsx`, and the legacy
  `Tooltip.tsx` wrapper) are deleted.

## Out of scope

- Reorganizing `/admin` navigation, changing `ADMIN_TABS`, rewriting `/admin` section list layouts
  onto `DataTableShell`, or redesigning accounts, roles, and share-link workflows (handled by the
  subsequent Admin, Accounts, and Sharing specification).
- Rewriting the justified virtualized gallery grid (`JustifiedGrid`), full-screen lightbox zoom and
  swipe mechanics (`Lightbox`, `ZoomableImage`, gesture `Sheet.tsx`), or `/diagnostic` (`D260809f`).
- Adding Storybook or a standalone external component documentation site.

## Plans

### UIS-P1: Foundation, semantic tokens, and core form/display primitives

- **Scope**: Configure `shadcn/ui` (`components.json`, `@/` path alias, `cn`), install
  `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, Tier 1 Radix packages, and
  DOM test dependencies (`jsdom` + `@testing-library/react`) in `packages/web`. Declare semantic
  dark/light (`@theme`, `.theme-dark`, `.theme-light` with `--color-ring`), `:focus` Chromium 79
  outline fallback, `@theme inline` brand aliases, status/scrim tokens, and iOS `>= 16px` mobile
  editable input sizing in `packages/web/src/styles.css`. Add `deriveUisPalette` and
  `uisPaletteProperties` in `packages/shared/src/branding.ts` (keeping
  `derivePalette`/`paletteProperties` unchanged), wire them into `packages/server/src/shell.ts`
  (updating `packages/server/test/shell.test.ts`), `packages/web/index.html`, and
  `packages/web/src/lib/branding.ts`. Add unguarded `color-mix(` detection to
  `packages/web/tools/legacy-css.ts`, update `packages/web/test/theme.test.ts`, and stage Tier 1
  primitives (`Button`, `Badge`, `Input`, `PasswordInput`, `Textarea`, `Label`, `Field`,
  `Checkbox`, `Switch`, `Select`, `Card`, `Separator`, `Skeleton`) under
  `packages/web/src/components/ui/next/`.
- **Temporary restrictions**: Tier 2 overlay/table primitives and Tier 3 composed patterns are not
  built yet (`UIS-P2`); live pages continue using `ui/index.tsx` and `admin/ui.tsx` until
  `UIS-P3`.
- **Acceptance**:
  - `pnpm --filter @lukarn/shared build && pnpm --filter @lukarn/web build` succeeds with zero
    `legacyCss` (`findUnloweredDeclarations`) errors, including zero unguarded `color-mix(` in
    compiled CSS.
  - `pnpm verify` passes, including DOM component tests under `packages/web/test/` (`cn`, `Button`
    default `type="button"` / `loading` / `asChild`, `Field` + `FieldControl` accessibility wiring
    on `Input`/`PasswordInput`/`Select.Trigger`, `Select` sentinel and `value={null}` reset
    behavior, and `IdentitySection`-style nested `--color-accent*` + theme class overrides),
    `packages/server/test/shell.test.ts`, and updated `packages/web/test/theme.test.ts` (static
    parity, `@theme inline` aliases, `:focus` fallback presence, and enumerated WCAG >= 4.5:1
    numerical contrast assertions).
  - `pnpm test:e2e` passes without regression after global `styles.css` and `shell.ts` changes.
- **Technical notes**:
  - Verify React 19 peer dependency compatibility and ref forwarding for all installed Tier 1
    `@radix-ui/react-*` packages.
  - Never use `color-mix()` or `oklch()` in literal colour custom properties, nor slash opacity
    modifiers on CSS variables in `components/ui/` (`D260809f`, `D260813d`).
  - Update `packages/web/tsconfig.json` and `packages/web/vite.config.ts` to resolve `@/` to
    `./src`.

### UIS-P2: Overlays, navigation, table primitives, and Lukarn composed patterns

- **Scope**: Install remaining Tier 2 Radix packages (`dialog`, `alert-dialog`, `dropdown-menu`,
  `popover`, `tooltip`, `tabs`, `toast`) with React 19 compatibility check, implement Tier 2
  primitives (`Dialog`, `AlertDialog`, `ConfirmDialog`, `Sheet`, `DropdownMenu`, `Popover`,
  `Tooltip`, `IconButton`, `Tabs`, `Table`, `Toaster`/`toast`) and Tier 3 composed patterns
  (`PageHeader`, `EmptyState`, `ResponsiveDialog`, `AccountMenu`, `SettingRow`, `DataTableShell`)
  under `packages/web/src/components/ui/next/`, add i18n accessibility labels (including Radix
  Toast provider/viewport labels) to `messages-en.ts` / `messages-fr.ts`, and mount root
  `TooltipProvider` + `Toaster` in `packages/web/src/App.tsx`.
- **Temporary restrictions**: Existing pages and admin sections continue using their legacy
  wrappers until `UIS-P3` swaps call sites cleanly; viewport-dependent CSS layout checks (crossing
  `md` in `ResponsiveDialog` and `DataTableShell` responsive hiding) are verified in real browsers
  in `UIS-P3`.
- **Acceptance**:
  - `pnpm --filter @lukarn/shared build && pnpm --filter @lukarn/web build` succeeds with zero
    `legacyCss` errors.
  - `pnpm verify` passes with DOM tests exercising `ConfirmDialog`/`AlertDialog` (Cancel initial
    focus, Escape idle-only, pending lock, inline error retention), `ResponsiveDialog` (single
    mounted tree preserving draft and element identity across media-query changes, optional
    description), `SettingRow` (horizontal vs `phoneOnly` passthrough/disclosure modes, `invalid`
    auto-open & lock), `DataTableShell` (desktop/mobile/loading/empty render branches),
    `AccountMenu` desktop `DropdownMenu` vs phone `Sheet` with `menuitem`s, `IconButton` +
    `portalContainer` + Lightbox key `stopPropagation`, and `toast` (single polite/assertive Radix
    announcer).
  - `pnpm test:e2e` passes without regression.
- **Technical notes**:
  - Verify React 19 peer compatibility for all newly added Tier 2 `@radix-ui/react-*` packages.
  - Style `@radix-ui/react-toast` strictly with local Tailwind classes using semantic tokens instead
    of importing third-party stylesheet bundles (`D260809f`).

### UIS-P3: Migrate application surfaces to UIS and remove legacy primitives

- **Scope**: Move staged primitives from `components/ui/next/` to `packages/web/src/components/ui/`,
  update `ui/index.tsx`, and migrate all callers across `packages/web/src/pages/` (`LoginPage`,
  `InvitePage`, `PairPage`, `SettingsPage`, `AdminPage`, `AlbumsPage`, `AlbumPage`, `SharePage`),
  `packages/web/src/components/` (`TopBar`, `AccountMenu`, `ShareModal`, `DateTimePicker`,
  `IdentityForm`, `DeviceLogin`, `AdminNav`, `Lightbox` menus/tooltips with dark `portalContainer`
  on header controls, `Sheet.tsx` capture-Escape coordination + `prefers-reduced-motion` instant
  stop transition, gallery inline editors `CommentsPanel`, `MediaCaption`, `AlbumDescription`,
  `SectionHeader` to `text-base md:text-sm`, and all `components/admin/*` sections keeping
  `ROW_CLASS` list layouts under `Card` + switching `notify` and `?oauth=` banners to `toast` +
  preserving inline errors on destructive `ConfirmDialog`s). Update Playwright E2E selectors in
  `packages/e2e/specs/` (`desktop.spec.ts`, `settings.spec.ts`, `admin.spec.ts`, `share.spec.ts`,
  `storage.spec.ts`, `accounts.spec.ts`) for Radix `Select` comboboxes and `AlertDialog` roles,
  while keeping `album.spec.ts`, `version.spec.ts`, and `member-invitations.spec.ts` assertions
  green. Delete legacy files (`admin/ui.tsx`, `ConfirmDialog.tsx`, `ActionMenu.tsx`, `Toast.tsx`,
  `components/PasswordInput.tsx`, `AppTopBar.tsx`, `LightboxChrome.tsx`, `AdminSectionHeader.tsx`,
  `ResponsiveDataList.tsx`, `ResponsiveSidePanel.tsx`, `SettingsShell.tsx`, and legacy
  `Tooltip.tsx`), while retaining `Sheet.tsx` for `Lightbox`, `BottomTabs`, and `AccountMenu`
  mobile.
- **Temporary restrictions**: None; completes `UIS`.
- **Acceptance**:
  - Zero remaining imports of `components/ui/next`, `components/admin/ui`, `ConfirmDialog`,
    `ActionMenu`, `components/PasswordInput`, `AppTopBar`, `LightboxChrome`, or legacy `Toast`
    across `packages/web/src/`.
  - Zero `zinc-*` or `light:*` colour utility overrides inside `packages/web/src/components/ui/`.
  - `pnpm verify` and `pnpm test:e2e` (Chromium desktop + WebKit phone) pass in full with zero
    skipped tests, including: phone `>= 16px` computed input font-size check, nested
    `IdentitySection` preview + dark viewer on light page computed `--color-ring` checks,
    `ResponsiveDialog` resize-across-`md` focus/draft retention check, and 3-step viewer `Escape`
    precedence (`menu -> sheet -> viewer`).
- **Technical notes**:
  - Migrate `LoginPage.tsx` off `components/PasswordInput.tsx` and move gallery icon glyphs
    (`BellIcon`, `CommentIcon`, `InfoIcon`, `KebabIcon`, `StarIcon`) to `lucide-react` or dedicated
    gallery owners before deleting `Tooltip.tsx`.
  - Keep `Lightbox.tsx` two-stop `Sheet.tsx` nonmodal caption interaction, `BottomTabs.tsx` Search
    sheet, and `AccountMenu.tsx` mobile `Sheet` untouched aside from capture-Escape coordination and
    reduced-motion instant stop commitment.
