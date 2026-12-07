import { Download, LogOut, Settings, SlidersHorizontal, User } from 'lucide-react';
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useLogout, useMe } from '@/api/hooks';
import { PoweredBy } from '@/components/PoweredBy';
import { Sheet } from '@/components/Sheet';
import { type MessageKey, useT } from '@/lib/i18n';
import { useInstallPrompt } from '@/lib/useInstallPrompt';
import { PHONE_QUERY, useMediaQuery } from '@/lib/useMediaQuery';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { ResponsiveDialog } from './responsive-dialog';
import { Separator } from './separator';

/** Account person icon sized via `className`. */
export function AccountIcon({ className }: { className?: string }): ReactElement {
  return <User className={className} aria-hidden="true" />;
}

/** Props accepted by the Tier 3 `AccountMenu` pattern. */
export interface AccountMenuProps {
  /** Trigger contents (top-bar badge on desktop, tab icon + label on phone). */
  trigger: ReactNode;
  /** Styling classes applied to the trigger `<button>`. */
  triggerClassName: string;
}

interface AccountMenuEntry {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
}

const SHEET_STOPS = ['auto'] as const;

const INSTALL_STEPS: readonly [MessageKey, MessageKey][] = [
  ['install.share', 'install.shareHint'],
  ['install.addToHome', 'install.addToHomeHint'],
  ['install.add', 'install.addHint'],
];

/**
 * Shared account menu switching at `PHONE_QUERY`: renders an anchored
 * `DropdownMenu` at `>= md` and retains the touch gesture `Sheet` below `md`.
 */
export function AccountMenu({ trigger, triggerClassName }: AccountMenuProps): ReactElement {
  const { data: user } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const install = useInstallPrompt();
  const t = useT();
  const phone = useMediaQuery(PHONE_QUERY);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const phoneMenuRef = useRef<HTMLDivElement>(null);
  const closingSheetRef = useRef(false);
  const openingInstallModalRef = useRef(false);
  const desktopContentRef = useRef<HTMLDivElement>(null);
  const desktopFooterRef = useRef<HTMLDivElement>(null);

  // Clear phone sheet state on breakpoint transitions so crossing to desktop and
  // back never reopens a dismissed sheet unexpectedly.
  useEffect(() => {
    if (!phone && sheetOpen) {
      closingSheetRef.current = true;
      setSheetOpen(false);
    }
  }, [phone, sheetOpen]);

  // Move initial focus into the phone Sheet's first menuitem and keep stray
  // focus inside the modal sheet while open.
  useEffect(() => {
    if (!phone || !sheetOpen) return;
    closingSheetRef.current = false;
    const firstItem = phoneMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
    firstItem?.focus();

    const onFocusIn = (event: FocusEvent): void => {
      if (closingSheetRef.current) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      const dialog = phoneMenuRef.current?.closest('[role="dialog"]');
      if (dialog && !dialog.contains(target)) {
        phoneMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
      }
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [phone, sheetOpen]);

  const handleSignOut = (): void => {
    logout.mutate(undefined, { onSuccess: () => void navigate('/login', { replace: true }) });
  };

  const handleInstall = (): void => {
    if (install.manuel) {
      if (!phone) {
        openingInstallModalRef.current = true;
      }
      setInstallHelpOpen(true);
    } else {
      install.installer();
    }
  };

  const handlePhoneMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    const items = Array.from(
      phoneMenuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIndex + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const handleDesktopContentKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Tab') return;
    const footerLinks = Array.from(
      desktopFooterRef.current?.querySelectorAll<HTMLElement>('a[href]') ?? [],
    );
    if (footerLinks.length === 0) return;

    const menuItems = Array.from(
      desktopContentRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    const activeEl = document.activeElement as HTMLElement | null;
    const footerIndex = activeEl ? footerLinks.indexOf(activeEl) : -1;

    // Radix Menu intercepts Tab on `role="menu"` containers. Bridge Tab / Shift+Tab
    // into the footer links (`Changelog`, optional `Update`) so keyboard users can
    // reach them while preserving arrow-key navigation across `menuitem`s.
    event.preventDefault();
    if (footerIndex === -1) {
      const target = event.shiftKey ? footerLinks[footerLinks.length - 1] : footerLinks[0];
      target?.focus();
      return;
    }

    if (event.shiftKey) {
      if (footerIndex > 0) {
        footerLinks[footerIndex - 1]?.focus();
      } else {
        menuItems[menuItems.length - 1]?.focus();
      }
      return;
    }

    if (footerIndex < footerLinks.length - 1) {
      footerLinks[footerIndex + 1]?.focus();
    } else {
      menuItems[0]?.focus();
    }
  };

  const entries: AccountMenuEntry[] = [
    {
      id: 'settings',
      label: t('prefs.title'),
      icon: <Settings className="size-4 text-muted-foreground" aria-hidden="true" />,
      onSelect: () => void navigate('/settings'),
    },
    ...(user?.admin
      ? [
          {
            id: 'admin',
            label: t('topbar.admin'),
            icon: <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden="true" />,
            onSelect: () => void navigate('/admin'),
          },
        ]
      : []),
    {
      id: 'sign-out',
      label: t('topbar.signOut'),
      icon: <LogOut className="size-4 text-muted-foreground" aria-hidden="true" />,
      onSelect: handleSignOut,
    },
    ...(install.disponible
      ? [
          {
            id: 'install',
            label: t('topbar.install'),
            icon: <Download className="size-4 text-muted-foreground" aria-hidden="true" />,
            onSelect: handleInstall,
          },
        ]
      : []),
  ];

  const headerLines = user
    ? [
        ...(user.username === null ? [] : [user.username]),
        ...(user.identity?.email ? [user.identity.email] : []),
      ]
    : [];

  const identityHeader = headerLines.length > 0 && (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span className="shrink-0 text-muted-foreground">
        <AccountIcon className="size-4" />
      </span>
      <div className="min-w-0">
        {headerLines.map((line, index) => (
          <p
            key={`${index}-${line}`}
            title={line}
            className={
              index === 0
                ? 'truncate text-sm font-medium text-foreground'
                : 'truncate text-xs text-muted-foreground'
            }
          >
            {line}
          </p>
        ))}
      </div>
    </div>
  );

  const installModal = installHelpOpen && (
    <ResponsiveDialog
      open={installHelpOpen}
      onClose={() => {
        openingInstallModalRef.current = false;
        setInstallHelpOpen(false);
      }}
      openerRef={triggerRef}
      title={t('install.title')}
    >
      <ol className="space-y-4">
        {INSTALL_STEPS.map(([titleKey, hintKey], index) => (
          <li key={titleKey} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
              {index + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{t(titleKey)}</p>
              <p className="text-xs text-muted-foreground">{t(hintKey)}</p>
            </div>
          </li>
        ))}
      </ol>
    </ResponsiveDialog>
  );

  return (
    <>
      {phone ? (
        <>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setSheetOpen((open) => !open)}
            className={triggerClassName}
            aria-label={t('topbar.account')}
            aria-haspopup="menu"
            aria-expanded={sheetOpen}
          >
            {trigger}
          </button>

          {sheetOpen && (
            <Sheet
              stops={SHEET_STOPS}
              stop={0}
              onStopChange={() => {
                closingSheetRef.current = true;
                setSheetOpen(false);
                triggerRef.current?.focus();
              }}
              label={t('topbar.account')}
            >
              <div className="pb-2">
                {identityHeader && (
                  <>
                    {identityHeader}
                    <Separator className="mb-1" />
                  </>
                )}

                <div
                  ref={phoneMenuRef}
                  role="menu"
                  onKeyDown={handlePhoneMenuKeyDown}
                  className="py-1"
                >
                  {entries.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closingSheetRef.current = true;
                        setSheetOpen(false);
                        triggerRef.current?.focus();
                        entry.onSelect();
                      }}
                      className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                    >
                      <span className="shrink-0">{entry.icon}</span>
                      {entry.label}
                    </button>
                  ))}
                </div>

                <Separator className="mt-1" />
                <div className="px-4 py-3">
                  <PoweredBy />
                </div>
              </div>
            </Sheet>
          )}
        </>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              ref={triggerRef}
              type="button"
              className={triggerClassName}
              aria-label={t('topbar.account')}
            >
              {trigger}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            ref={desktopContentRef}
            align="end"
            onCloseAutoFocus={(event) => {
              // Keep Radix DropdownMenu from returning focus to the trigger while
              // the manual Install ResponsiveDialog is opening.
              if (openingInstallModalRef.current) {
                openingInstallModalRef.current = false;
                event.preventDefault();
              }
            }}
            onKeyDown={handleDesktopContentKeyDown}
            className="w-64 p-0"
          >
            {identityHeader && (
              <>
                {identityHeader}
                <DropdownMenuSeparator className="mx-0 my-0" />
              </>
            )}

            <DropdownMenuGroup className="p-1">
              {entries.map((entry) => (
                <DropdownMenuItem
                  key={entry.id}
                  onSelect={entry.onSelect}
                  className="gap-3 px-3 py-2"
                >
                  {entry.icon}
                  {entry.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>

            <DropdownMenuSeparator className="mx-0 my-0" />
            <div ref={desktopFooterRef} className="px-4 py-3">
              <PoweredBy />
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {installModal}
    </>
  );
}
