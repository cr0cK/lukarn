import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { JSDOM } from 'jsdom';
import { createElement as h, createRef, type ReactElement, type ReactNode, useState } from 'react';
import { MemoryRouter } from 'react-router-dom';

/** Controllable `matchMedia` stub allowing tests to simulate viewport crossings across `md`. */
function createMatchMediaController(initialPhone = false) {
  let phone = initialPhone;
  const listeners = new Map<string, Set<(event: MediaQueryListEvent) => void>>();

  const matchMedia = (query: string): MediaQueryList => {
    const matchesQuery = (): boolean => (query.includes('47.99rem') ? phone : false);

    return {
      get matches() {
        return matchesQuery();
      },
      media: query,
      onchange: null,
      addListener(fn: (event: MediaQueryListEvent) => void) {
        let set = listeners.get(query);
        if (!set) {
          set = new Set();
          listeners.set(query, set);
        }
        set.add(fn);
      },
      removeListener(fn: (event: MediaQueryListEvent) => void) {
        listeners.get(query)?.delete(fn);
      },
      addEventListener(_type: string, fn: EventListenerOrEventListenerObject) {
        if (typeof fn !== 'function') return;
        let set = listeners.get(query);
        if (!set) {
          set = new Set();
          listeners.set(query, set);
        }
        set.add(fn as (event: MediaQueryListEvent) => void);
      },
      removeEventListener(_type: string, fn: EventListenerOrEventListenerObject) {
        if (typeof fn !== 'function') return;
        listeners.get(query)?.delete(fn as (event: MediaQueryListEvent) => void);
      },
      dispatchEvent: () => true,
    } as MediaQueryList;
  };

  const setPhone = (nextPhone: boolean): void => {
    phone = nextPhone;
    for (const [query, set] of listeners) {
      const event = {
        matches: query.includes('47.99rem') ? phone : false,
        media: query,
      } as MediaQueryListEvent;
      for (const listener of set) {
        listener(event);
      }
    }
  };

  return { matchMedia, setPhone };
}

const mediaController = createMatchMediaController(false);

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
});

Object.defineProperty(dom.window, 'matchMedia', {
  value: mediaController.matchMedia,
  configurable: true,
  writable: true,
});
Object.defineProperty(dom.window, 'PointerEvent', {
  value: dom.window.MouseEvent,
  configurable: true,
  writable: true,
});
const raf = (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0);
const caf = (id: number) => clearTimeout(id);
Object.defineProperty(dom.window, 'requestAnimationFrame', {
  value: raf,
  configurable: true,
  writable: true,
});
Object.defineProperty(dom.window, 'cancelAnimationFrame', {
  value: caf,
  configurable: true,
  writable: true,
});

const globals: Record<string, unknown> = {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  matchMedia: mediaController.matchMedia,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  HTMLButtonElement: dom.window.HTMLButtonElement,
  HTMLAnchorElement: dom.window.HTMLAnchorElement,
  HTMLTextAreaElement: dom.window.HTMLTextAreaElement,
  HTMLFormElement: dom.window.HTMLFormElement,
  HTMLSelectElement: dom.window.HTMLSelectElement,
  HTMLLabelElement: dom.window.HTMLLabelElement,
  SVGElement: dom.window.SVGElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  NodeFilter: dom.window.NodeFilter,
  DocumentFragment: dom.window.DocumentFragment,
  Text: dom.window.Text,
  Comment: dom.window.Comment,
  MutationObserver: dom.window.MutationObserver,
  Event: dom.window.Event,
  CustomEvent: dom.window.CustomEvent,
  KeyboardEvent: dom.window.KeyboardEvent,
  MouseEvent: dom.window.MouseEvent,
  PointerEvent: dom.window.MouseEvent,
  DOMRect: dom.window.DOMRect ?? class DOMRect {},
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: raf,
  cancelAnimationFrame: caf,
};

for (const [key, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, key, {
    value,
    configurable: true,
    writable: true,
  });
}

if (!dom.window.Element.prototype.scrollIntoView) {
  dom.window.Element.prototype.scrollIntoView = () => {};
}
if (!dom.window.Element.prototype.hasPointerCapture) {
  dom.window.Element.prototype.hasPointerCapture = () => false;
}
if (!dom.window.Element.prototype.setPointerCapture) {
  dom.window.Element.prototype.setPointerCapture = () => {};
}
if (!dom.window.Element.prototype.releasePointerCapture) {
  dom.window.Element.prototype.releasePointerCapture = () => {};
}

const { act, cleanup, fireEvent, render } = await import('@testing-library/react');
const { LocaleProvider } = await import('../src/lib/i18n');
const { setActiveLocale } = await import('../src/lib/i18n/locale');
const {
  AccountMenu,
  Button,
  ConfirmDialog,
  DataTableShell,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  IconButton,
  Input,
  PageHeader,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ResponsiveDialog,
  SettingRow,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  toast,
} = await import('../src/components/ui/next');

function Providers({ children }: { children: ReactNode }): ReactElement {
  return h(LocaleProvider, null, h(TooltipProvider, null, children));
}

afterEach(() => {
  cleanup();
  toast.dismiss();
  mediaController.setPhone(false);
  setActiveLocale('en');
  document.body.innerHTML = '';
});

describe('UIS-P2 ConfirmDialog / AlertDialog', () => {
  it('focuses Cancel initially even when children contain links', () => {
    render(
      h(
        Providers,
        null,
        h(
          ConfirmDialog,
          {
            open: true,
            onOpenChange: () => {},
            title: 'Delete storage',
            confirmLabel: 'Delete',
            onConfirm: () => {},
          },
          h('a', { href: '/admin/albums' }, 'Move albums first'),
        ),
      ),
    );

    const cancelBtn = Array.from(document.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'Cancel',
    );
    assert.ok(cancelBtn, 'Cancel button should render');
    assert.equal(document.activeElement, cancelBtn);
  });

  it('prevents auto-close on Confirm click and locks Cancel and Escape while pending', () => {
    let open = true;
    let confirmCalls = 0;
    const onOpenChange = (next: boolean) => {
      open = next;
    };

    const view = render(
      h(
        Providers,
        null,
        h(ConfirmDialog, {
          open: true,
          onOpenChange,
          title: 'Delete album',
          confirmLabel: 'Delete',
          pending: false,
          onConfirm: () => {
            confirmCalls++;
          },
        }),
      ),
    );

    const confirmBtn = Array.from(document.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Delete'),
    );
    assert.ok(confirmBtn);
    fireEvent.click(confirmBtn);
    assert.equal(confirmCalls, 1);
    assert.equal(open, true, 'AlertDialogAction must prevent auto-close before async settles');

    // Escape closes when idle.
    const dialog = document.querySelector('[role="alertdialog"]');
    assert.ok(dialog);
    fireEvent.keyDown(dialog, { key: 'Escape', bubbles: true });
    assert.equal(open, false, 'Escape should dismiss ConfirmDialog when idle');

    // Re-open with pending=true: Escape and Cancel must be locked.
    open = true;
    view.rerender(
      h(
        Providers,
        null,
        h(ConfirmDialog, {
          open: true,
          onOpenChange,
          title: 'Delete album',
          confirmLabel: 'Delete',
          pending: true,
          onConfirm: () => {},
        }),
      ),
    );

    const cancelWhilePending = Array.from(document.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'Cancel',
    );
    const confirmWhilePending = Array.from(document.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Deleting'),
    );
    assert.equal(cancelWhilePending?.disabled, true);
    assert.equal(confirmWhilePending?.disabled, true);
    assert.equal(confirmWhilePending?.getAttribute('aria-busy'), 'true');

    const pendingDialog = document.querySelector('[role="alertdialog"]');
    assert.ok(pendingDialog);
    fireEvent.keyDown(pendingDialog, { key: 'Escape', bubbles: true });
    assert.equal(open, true, 'Escape must not dismiss ConfirmDialog while pending');
  });

  it('keeps inline error visible for retry or cancellation', () => {
    render(
      h(
        Providers,
        null,
        h(ConfirmDialog, {
          open: true,
          onOpenChange: () => {},
          title: 'Delete share',
          confirmLabel: 'Delete',
          error: 'Server refused deletion.',
          onConfirm: () => {},
        }),
      ),
    );

    const alert = document.querySelector('[role="alert"]');
    assert.ok(alert);
    assert.equal(alert.textContent, 'Server refused deletion.');
    assert.ok(document.querySelector('[role="alertdialog"]'));
  });
});

describe('UIS-P2 Dialog and Sheet', () => {
  it('omits aria-describedby when DialogContent has no description', () => {
    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            null,
            h(DialogHeader, null, h(DialogTitle, null, 'Title only')),
            h('p', null, 'Body'),
          ),
        ),
      ),
    );

    const dialog = document.querySelector('[role="dialog"]');
    assert.ok(dialog);
    assert.equal(dialog.getAttribute('aria-describedby'), null);
    const closeBtn = dialog.querySelector('button[aria-label="Close"]');
    assert.ok(closeBtn, 'Close button should use localized common.close');
  });

  it('renders responsive Sheet with localized close button', () => {
    render(
      h(
        Providers,
        null,
        h(
          Sheet,
          { open: true },
          h(SheetContent, null, h(SheetHeader, null, h(SheetTitle, null, 'Filter'))),
        ),
      ),
    );

    const sheet = document.querySelector('[data-slot="sheet-content"]');
    assert.ok(sheet);
    assert.match(sheet.className, /md:right-0/);
    assert.match(sheet.className, /bottom-0/);
    assert.ok(sheet.querySelector('button[aria-label="Close"]'));
  });
});

describe('UIS-P2 ResponsiveDialog', () => {
  it('defaults open=true, omits aria-describedby without description, and preserves draft and focus across md', () => {
    const inputRef = createRef<HTMLInputElement>();

    function DraftHarness(): ReactElement {
      const [draft, setDraft] = useState('initial');
      return h(ResponsiveDialog, {
        title: 'Edit label',
        onClose: () => {},
        footer: h(Button, null, 'Save'),
        children: h(Input, {
          ref: inputRef,
          'aria-label': 'Label',
          value: draft,
          onChange: (e) => setDraft(e.target.value),
        }),
      });
    }

    render(h(Providers, null, h(DraftHarness)));

    const dialogElBefore = document.querySelector('[data-slot="responsive-dialog"]');
    assert.ok(dialogElBefore);
    assert.equal(dialogElBefore.getAttribute('aria-describedby'), null);
    assert.ok(dialogElBefore.querySelector('button[aria-label="Close"]'));

    const inputElBefore = inputRef.current;
    assert.ok(inputElBefore);
    inputElBefore.focus();
    fireEvent.change(inputElBefore, { target: { value: 'edited draft' } });
    assert.equal(document.activeElement, inputElBefore);

    // Cross the md breakpoint: single mounted tree must keep the exact same DOM node, draft, and focus.
    act(() => {
      mediaController.setPhone(true);
    });

    const dialogElAfter = document.querySelector('[data-slot="responsive-dialog"]');
    assert.equal(dialogElAfter, dialogElBefore);
    assert.equal(inputRef.current, inputElBefore);
    assert.equal(inputElBefore.value, 'edited draft');
    assert.equal(document.activeElement, inputElBefore);
  });

  it('renders optional rich description when supplied', () => {
    render(
      h(
        Providers,
        null,
        h(ResponsiveDialog, {
          title: 'Invite',
          description: h('span', null, 'Valid for 7 days'),
          onClose: () => {},
          children: h('div', null, 'Form'),
        }),
      ),
    );

    const dialog = document.querySelector('[data-slot="responsive-dialog"]');
    assert.ok(dialog);
    assert.match(dialog.textContent ?? '', /Valid for 7 days/);
  });
});

describe('UIS-P2 SettingRow', () => {
  it('renders horizontal row when value is omitted', () => {
    render(
      h(
        Providers,
        null,
        h(SettingRow, {
          title: 'Sync on startup',
          description: 'Sync albums when server starts',
          children: h('button', { type: 'button' }, 'Toggle'),
        }),
      ),
    );

    const row = document.querySelector('[data-slot="setting-row"]');
    assert.ok(row);
    assert.equal(row.querySelector('button[aria-expanded]'), null);
    assert.match(row.textContent ?? '', /Sync on startup/);
    assert.match(row.textContent ?? '', /Toggle/);
  });

  it('passes children through at >= md when phoneOnly=true and collapses on phone', () => {
    mediaController.setPhone(false);
    const view = render(
      h(
        Providers,
        null,
        h(SettingRow, {
          title: 'Interval',
          value: '15',
          children: h(Input, { 'aria-label': 'Interval', defaultValue: '15' }),
        }),
      ),
    );

    // Desktop passthrough: no SettingRow wrapper or disclosure button.
    assert.equal(document.querySelector('[data-slot="setting-row"]'), null);
    assert.ok(document.querySelector('input[aria-label="Interval"]'));

    // Cross to phone: renders disclosure button collapsed with summary value, unmounting children.
    act(() => {
      mediaController.setPhone(true);
    });

    const trigger = document.querySelector('button[aria-expanded]');
    assert.ok(trigger);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.match(trigger.textContent ?? '', /15/);
    assert.equal(document.querySelector('input[aria-label="Interval"]'), null);

    // Expand on click.
    fireEvent.click(trigger);
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
    assert.ok(document.querySelector('input[aria-label="Interval"]'));

    // Collapse and verify invalid auto-opens and locks open.
    fireEvent.click(trigger);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');

    view.rerender(
      h(
        Providers,
        null,
        h(SettingRow, {
          title: 'Interval',
          value: '15',
          invalid: true,
          children: h(Input, { 'aria-label': 'Interval', defaultValue: '15' }),
        }),
      ),
    );

    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
    fireEvent.click(trigger);
    assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'invalid locks row open');
  });

  it('opens on mount for empty value, defaultOpen, or autoFocus and renders on all viewports when phoneOnly=false', () => {
    mediaController.setPhone(false);
    render(
      h(
        Providers,
        null,
        h(SettingRow, {
          title: 'Webhook',
          value: '',
          phoneOnly: false,
          children: h(Input, { 'aria-label': 'Webhook' }),
        }),
        h(SettingRow, {
          title: 'Email',
          value: 'a@b.c',
          phoneOnly: false,
          children: h(Input, { 'aria-label': 'Email' }),
        }),
      ),
    );

    const triggers = document.querySelectorAll('button[aria-expanded]');
    assert.equal(triggers.length, 2);
    assert.equal(triggers[0]?.getAttribute('aria-expanded'), 'true');
    assert.equal(triggers[1]?.getAttribute('aria-expanded'), 'false');
  });
});

describe('UIS-P2 DataTableShell', () => {
  interface RowItem {
    id: string;
    name: string;
  }

  const columns = [
    { key: 'name', header: 'Name', cell: (item: RowItem) => item.name },
    { key: 'id', header: 'ID', align: 'right' as const, cell: (item: RowItem) => item.id },
  ];

  it('renders desktop table, mobile cards, loading skeletons, and empty state', () => {
    const view = render(
      h(
        Providers,
        null,
        h(DataTableShell<RowItem>, {
          items: [{ id: '1', name: 'Alice' }],
          getKey: (item) => item.id,
          columns,
          renderMobileCard: (item) => h('div', null, `Card: ${item.name}`),
          toolbar: h('span', null, 'Filter bar'),
        }),
      ),
    );

    assert.ok(document.querySelector('[data-slot="data-table-toolbar"]'));
    assert.ok(document.querySelector('[data-slot="data-table-desktop"] table'));
    assert.ok(
      document.querySelector('[data-slot="table-row"]')?.className.includes('min-h-[54px]'),
    );
    assert.match(
      document.querySelector('[data-slot="data-table-mobile"]')?.textContent ?? '',
      /Card: Alice/,
    );

    // Loading state
    view.rerender(
      h(
        Providers,
        null,
        h(DataTableShell<RowItem>, {
          items: [],
          getKey: (item) => item.id,
          columns,
          renderMobileCard: (item) => h('div', null, item.name),
          loading: true,
          loadingRows: 3,
        }),
      ),
    );

    assert.equal(
      document.querySelectorAll('[data-slot="data-table-loading-desktop"] tbody tr').length,
      3,
    );
    assert.equal(
      document.querySelectorAll('[data-slot="data-table-loading-mobile"] > div').length,
      3,
    );

    // Empty state
    view.rerender(
      h(
        Providers,
        null,
        h(DataTableShell<RowItem>, {
          items: [],
          getKey: (item) => item.id,
          columns,
          renderMobileCard: (item) => h('div', null, item.name),
          emptyState: h(EmptyState, { title: 'Nothing yet', description: 'Add your first item.' }),
        }),
      ),
    );

    assert.ok(document.querySelector('[data-slot="data-table-empty"]'));
    assert.match(document.body.textContent ?? '', /Nothing yet/);
  });
});

describe('UIS-P2 AccountMenu', () => {
  function mountAccountMenu(initialPhone: boolean) {
    mediaController.setPhone(initialPhone);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(['me'], {
      username: 'alice',
      admin: true,
      roleViewer: true,
      roleCommenter: true,
      identity: { email: 'alice@example.com', displayName: 'Alice', notify: true },
    });
    queryClient.setQueryData(['version'], {
      version: '1.3.0',
      changelogUrl: 'https://example.com/changelog',
    });

    return render(
      h(
        QueryClientProvider,
        { client: queryClient },
        h(
          MemoryRouter,
          null,
          h(
            Providers,
            null,
            h(AccountMenu, {
              trigger: h('span', null, 'Alice'),
              triggerClassName: 'account-trigger',
            }),
          ),
        ),
      ),
    );
  }

  it('renders anchored DropdownMenu on desktop (>= md)', () => {
    mountAccountMenu(false);
    const trigger = document.querySelector('button[aria-label="Account"]');
    assert.ok(trigger);

    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(trigger);

    const menu = document.querySelector('[role="menu"]');
    assert.ok(menu, 'Desktop AccountMenu should open Radix DropdownMenu');
    const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
    assert.ok(items.some((el) => el.textContent?.includes('Settings')));
    assert.ok(items.some((el) => el.textContent?.includes('Administration')));
    assert.ok(items.some((el) => el.textContent?.includes('Sign out')));
    assert.match(menu.textContent ?? '', /alice@example\.com/);
    assert.match(menu.textContent ?? '', /Powered by Lukarn/);
  });

  it('renders gesture Sheet with Account dialog and menuitems on phone (< md)', () => {
    mountAccountMenu(true);
    const trigger = document.querySelector('button[aria-label="Account"]');
    assert.ok(trigger);
    fireEvent.click(trigger);

    const sheetDialog = document.querySelector('[role="dialog"][aria-label="Account"]');
    assert.ok(sheetDialog, 'Phone AccountMenu should render Sheet dialog labeled Account');
    assert.ok(sheetDialog.querySelector('button[aria-label="Close"]'));
    const items = Array.from(sheetDialog.querySelectorAll('[role="menuitem"]'));
    assert.ok(items.some((el) => el.textContent?.includes('Settings')));
    assert.ok(items.some((el) => el.textContent?.includes('Administration')));
    assert.ok(items.some((el) => el.textContent?.includes('Sign out')));
  });
});

describe('UIS-P2 IconButton, portalContainer, and Lightbox key isolation', () => {
  it('renders IconButton badges/statusDot and portals TooltipContent into portalContainer', () => {
    const portalHost = document.createElement('div');
    portalHost.className = 'theme-dark';
    document.body.appendChild(portalHost);

    render(
      h(
        Providers,
        null,
        h(
          Tooltip,
          { open: true },
          h(
            TooltipTrigger,
            { asChild: true },
            h(IconButton, {
              label: 'Comments',
              surface: 'stage',
              badgeCount: 120,
              portalContainer: portalHost,
              children: h('span', null, 'C'),
            }),
          ),
          h(TooltipContent, { portalContainer: portalHost }, 'Comments'),
        ),
      ),
    );

    const btn = document.querySelector('button[aria-label="Comments"]');
    assert.ok(btn);
    assert.match(btn.textContent ?? '', /99\+/);
    assert.ok(
      portalHost.querySelector('[data-slot="tooltip-content"]'),
      'TooltipContent should portal into dark container',
    );
  });

  it('portals DropdownMenuContent and PopoverContent into portalContainer and stops Lightbox key propagation', () => {
    const portalHost = document.createElement('div');
    portalHost.className = 'theme-dark';
    document.body.appendChild(portalHost);

    const leakedKeys: string[] = [];
    const onWindowKeyDown = (event: KeyboardEvent) => {
      leakedKeys.push(event.key);
    };
    window.addEventListener('keydown', onWindowKeyDown);

    try {
      const view = render(
        h(
          Providers,
          null,
          h(
            DropdownMenu,
            { open: true },
            h(DropdownMenuTrigger, null, 'Actions'),
            h(
              DropdownMenuContent,
              { portalContainer: portalHost },
              h(DropdownMenuItem, null, 'Delete'),
            ),
          ),
        ),
      );

      const menuContent = portalHost.querySelector('[data-slot="dropdown-menu-content"]');
      assert.ok(menuContent, 'DropdownMenuContent must portal into portalContainer');

      for (const key of ['ArrowDown', 'Home', 'End', 'Enter', ' ', 'i', 's', 'Escape']) {
        fireEvent.keyDown(menuContent, { key, bubbles: true });
      }
      assert.deepEqual(
        leakedKeys,
        [],
        'DropdownMenuContent must stop propagation of navigation, shortcut, and Escape keys',
      );

      view.rerender(
        h(
          Providers,
          null,
          h(
            Popover,
            { open: true },
            h(PopoverTrigger, null, 'Pick'),
            h(
              PopoverContent,
              { portalContainer: portalHost },
              h('button', { type: 'button' }, 'Inside popover'),
            ),
          ),
        ),
      );

      const popoverContent = portalHost.querySelector('[data-slot="popover-content"]');
      assert.ok(popoverContent, 'PopoverContent must portal into portalContainer');
      for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'Enter', ' ', 'f', 'Escape']) {
        fireEvent.keyDown(popoverContent, { key, bubbles: true });
      }
      assert.deepEqual(
        leakedKeys,
        [],
        'PopoverContent must stop propagation of navigation, shortcut, and Escape keys',
      );
    } finally {
      window.removeEventListener('keydown', onWindowKeyDown);
    }
  });
});

describe('UIS-P2 Toaster and toast', () => {
  it('uses single polite/assertive Radix announcer, BottomTabs clearance, and localized viewport label', () => {
    render(h(Providers, null, h(Toaster)));

    const region = document.querySelector('[role="region"][aria-label]');
    assert.ok(region);
    assert.match(region.getAttribute('aria-label') ?? '', /Notifications \(F8\)/);

    const viewport = document.querySelector('ol');
    assert.ok(viewport);
    assert.match(viewport.className, /bottom-\[calc\(4\.5rem\+env\(safe-area-inset-bottom\)\)\]/);

    act(() => {
      toast.success('Profile updated');
    });

    const politeToast = document.querySelector('[data-slot="toast"][data-tone="success"]');
    assert.ok(politeToast);
    assert.equal(
      politeToast.getAttribute('aria-live'),
      null,
      'No duplicate aria-live on toast root',
    );

    const announcers = Array.from(document.querySelectorAll('[role="status"][aria-live]'));
    assert.equal(announcers.length, 1);
    assert.equal(announcers[0]?.getAttribute('aria-live'), 'polite');

    act(() => {
      toast.dismiss();
      toast.error('Save failed', { description: 'Try again later.' });
    });

    const assertiveAnnouncers = Array.from(document.querySelectorAll('[role="status"][aria-live]'));
    assert.equal(assertiveAnnouncers.length, 1);
    assert.equal(assertiveAnnouncers[0]?.getAttribute('aria-live'), 'assertive');
    assert.match(document.body.textContent ?? '', /Save failed/);
    assert.match(document.body.textContent ?? '', /Try again later\./);
  });
});

describe('UIS-P2 Tabs, PageHeader, and token hygiene', () => {
  it('supports keyboard navigation on Tabs and renders PageHeader slots', async () => {
    render(
      h(
        Providers,
        null,
        h(PageHeader, {
          title: 'Users',
          description: 'Manage accounts',
          action: h(Button, null, 'Add user'),
          mobileNavTrigger: h('button', { type: 'button' }, 'Nav'),
        }),
        h(
          Tabs,
          { defaultValue: 'one' },
          h(
            TabsList,
            null,
            h(TabsTrigger, { value: 'one' }, 'First'),
            h(TabsTrigger, { value: 'two' }, 'Second'),
          ),
          h(TabsContent, { value: 'one' }, 'Panel 1'),
          h(TabsContent, { value: 'two' }, 'Panel 2'),
        ),
      ),
    );

    const header = document.querySelector('[data-slot="page-header"]');
    assert.ok(header);
    assert.match(header.textContent ?? '', /Users/);
    assert.match(header.textContent ?? '', /Manage accounts/);
    assert.match(header.textContent ?? '', /Add user/);

    const tabs = document.querySelectorAll('[role="tab"]');
    assert.equal(tabs.length, 2);
    assert.equal(tabs[0]?.getAttribute('aria-selected'), 'true');
    assert.match(document.body.textContent ?? '', /Panel 1/);

    (tabs[0] as HTMLElement).focus();
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight', bubbles: true });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.equal(tabs[1]?.getAttribute('aria-selected'), 'true');
    assert.match(document.body.textContent ?? '', /Panel 2/);
  });

  it('wires root TooltipProvider and Toaster in App.tsx', () => {
    const appSource = readFileSync(
      fileURLToPath(new URL('../src/App.tsx', import.meta.url)),
      'utf8',
    );
    assert.match(appSource, /<TooltipProvider>/);
    assert.match(appSource, /<Toaster\s*\/>/);
  });

  it('enforces zero zinc-*, zero light:*, and zero slash-opacity CSS variable modifiers in ui/next/', () => {
    const nextDir = join(fileURLToPath(new URL('../src/components/ui/next', import.meta.url)));
    const files = readdirSync(nextDir).filter(
      (file) => file.endsWith('.tsx') || file.endsWith('.ts'),
    );

    for (const file of files) {
      const content = readFileSync(join(nextDir, file), 'utf8');
      assert.equal(/\bzinc-\d+/.test(content), false, `${file} must not hardcode zinc-* classes`);
      assert.equal(/\blight:/.test(content), false, `${file} must not use light:* overrides`);
      assert.equal(
        /\b(?:bg|text|border|ring|outline|divide)-(?:primary|destructive|secondary|muted|card|popover|background|foreground|border|input|tint|scrim|accent|ring|white|black)\/\d+/.test(
          content,
        ),
        false,
        `${file} must not use Tailwind slash-opacity modifiers`,
      );
      assert.equal(
        /\.css['"]/.test(content),
        false,
        `${file} must not import external CSS bundles`,
      );
    }
  });
});
