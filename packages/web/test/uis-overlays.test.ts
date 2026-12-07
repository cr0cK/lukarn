import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { JSDOM } from 'jsdom';
import {
  createElement as h,
  createRef,
  Fragment,
  type ReactElement,
  type ReactNode,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { MemoryRouter } from 'react-router-dom';

/** Controllable `matchMedia` stub allowing tests to simulate viewport crossings across `md`. */
function createMatchMediaController(initialPhone = false) {
  let phone = initialPhone;
  let reducedMotion = false;
  let coarse = false;
  const listeners = new Map<string, Set<(event: MediaQueryListEvent) => void>>();

  const matchMedia = (query: string): MediaQueryList => {
    const matchesQuery = (): boolean => {
      if (query.includes('47.99rem')) return phone;
      if (query.includes('prefers-reduced-motion')) return reducedMotion;
      if (query.includes('pointer: coarse')) return coarse;
      return false;
    };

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

  const setReducedMotion = (nextReduced: boolean): void => {
    reducedMotion = nextReduced;
  };

  const setCoarse = (nextCoarse: boolean): void => {
    coarse = nextCoarse;
    for (const [query, set] of listeners) {
      if (!query.includes('pointer: coarse')) continue;
      const event = { matches: coarse, media: query } as MediaQueryListEvent;
      for (const listener of set) {
        listener(event);
      }
    }
  };

  return { matchMedia, setPhone, setReducedMotion, setCoarse };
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

const { act, cleanup, fireEvent, render, screen } = await import('@testing-library/react');
const { LocaleProvider } = await import('../src/lib/i18n');
const { setActiveLocale } = await import('../src/lib/i18n/locale');
const { fr } = await import('../src/lib/i18n/messages-fr');
const {
  AccountMenu,
  AlertDialog,
  AlertDialogContent,
  Button,
  ConfirmDialog,
  DataTableShell,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  EmptyState,
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  PageHeader,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ResponsiveDialog,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
} = await import('../src/components/ui');
const { Sheet: GallerySheet } = await import('../src/components/Sheet');
const { DateTimePicker } = await import('../src/components/DateTimePicker');

function Providers({ children }: { children: ReactNode }): ReactElement {
  return h(LocaleProvider, null, h(TooltipProvider, null, children));
}

afterEach(() => {
  cleanup();
  toast.dismiss();
  mediaController.setPhone(false);
  mediaController.setReducedMotion(false);
  mediaController.setCoarse(false);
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
    assert.ok(document.activeElement === cancelBtn, 'Cancel button should have initial focus');
  });

  it('traps focus on dialog container when opened with pending=true', () => {
    const openerRef = createRef<HTMLButtonElement>();
    function Harness(): ReactElement {
      const [open, setOpen] = useState(false);
      return h(
        FragmentHost,
        null,
        h(Button, { ref: openerRef, onClick: () => setOpen(true) }, 'Opener'),
        h(ConfirmDialog, {
          open,
          onOpenChange: setOpen,
          title: 'Deleting',
          confirmLabel: 'Delete',
          pending: true,
          onConfirm: () => {},
        }),
      );
    }

    render(h(Providers, null, h(Harness)));
    const opener = openerRef.current!;
    opener.focus();
    fireEvent.click(opener);

    const dialog = document.querySelector('[role="alertdialog"]');
    assert.ok(dialog);
    assert.ok(document.activeElement !== opener, 'Focus must not stay on external opener');
    assert.ok(document.activeElement === dialog, 'Focus falls back to alertdialog container');
  });

  it('exercises full controlled async lifecycle: pending lock, error retention, retry success, and opener focus restoration', async () => {
    const openerRef = createRef<HTMLButtonElement>();

    function AsyncConfirmHarness(): ReactElement {
      const [open, setOpen] = useState(false);
      const [pending, setPending] = useState(false);
      const [error, setError] = useState<string | null>(null);
      const [attempt, setAttempt] = useState(0);

      return h(
        FragmentHost,
        null,
        h(Button, { ref: openerRef, onClick: () => setOpen(true) }, 'Remove item'),
        h(ConfirmDialog, {
          open,
          onOpenChange: setOpen,
          title: 'Delete share',
          confirmLabel: 'Delete',
          pending,
          error,
          onConfirm: () => {
            setAttempt((n) => n + 1);
            setPending(true);
            setError(null);
          },
        }),
        h(
          Button,
          {
            id: 'fail-step',
            onClick: () => {
              setPending(false);
              setError('Server refused deletion.');
            },
          },
          `Fail ${attempt}`,
        ),
        h(
          Button,
          {
            id: 'succeed-step',
            onClick: () => {
              setPending(false);
              setOpen(false);
            },
          },
          'Succeed',
        ),
      );
    }

    render(h(Providers, null, h(AsyncConfirmHarness)));

    const opener = openerRef.current!;
    opener.focus();
    fireEvent.click(opener);

    const dialog = document.querySelector('[role="alertdialog"]')!;
    assert.ok(dialog);

    // Focus Confirm, click it so pending locks both buttons -> focus trap must stay inside dialog.
    const confirmBtn = Array.from(dialog.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Delete'),
    )!;
    confirmBtn.focus();
    fireEvent.click(confirmBtn);
    assert.ok(document.querySelector('[role="alertdialog"]'), 'Must stay open while pending');

    const cancelPending = Array.from(dialog.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'Cancel',
    )!;
    assert.equal(cancelPending.disabled, true);
    assert.equal(confirmBtn.disabled, true);
    assert.equal(confirmBtn.getAttribute('aria-busy'), 'true');

    const pendingOutsideBtn = document.createElement('button');
    pendingOutsideBtn.textContent = 'Outside pending';
    document.body.appendChild(pendingOutsideBtn);
    pendingOutsideBtn.focus();
    assert.ok(
      dialog.contains(document.activeElement),
      'ConfirmDialog must keep focus trapped inside dialog when transition to pending disables buttons',
    );
    pendingOutsideBtn.remove();

    // Escape is locked while pending.
    fireEvent.keyDown(dialog, { key: 'Escape', bubbles: true });
    assert.ok(document.querySelector('[role="alertdialog"]'));

    // Simulate failure: dialog remains open with inline error for retry or cancel.
    const failBtn = document.querySelector('#fail-step')!;
    fireEvent.click(failBtn);
    const alert = document.querySelector('[role="alert"]');
    assert.equal(alert?.textContent, 'Server refused deletion.');
    assert.equal(cancelPending.disabled, false);

    // Retry and succeed -> controlled close restores focus to opener.
    fireEvent.click(confirmBtn);
    const succeedBtn = document.querySelector('#succeed-step')!;
    fireEvent.click(succeedBtn);

    assert.equal(document.querySelector('[role="alertdialog"]') === null, true);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.ok(document.activeElement === opener, 'Closing ConfirmDialog restores focus to opener');

    // Reopen and verify Escape closes when idle and restores focus to opener.
    fireEvent.click(opener);
    const reopened = document.querySelector('[role="alertdialog"]')!;
    fireEvent.keyDown(reopened, { key: 'Escape', bubbles: true });
    assert.equal(document.querySelector('[role="alertdialog"]') === null, true);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.ok(document.activeElement === opener, 'Escape restores focus to opener');
  });

  it('traps focus on fieldset-disabled and confirmDisabled transitions while keeping child Popover open', () => {
    function FieldsetAndPopoverHarness(): ReactElement {
      const [pending, setPending] = useState(false);
      const [confirmDisabled, setConfirmDisabled] = useState(false);
      const [popOpen, setPopOpen] = useState(false);
      return h(
        FragmentHost,
        null,
        h(
          ConfirmDialog,
          {
            open: true,
            onOpenChange: () => {},
            title: 'Save setup',
            confirmLabel: 'Confirm',
            pending,
            confirmDisabled,
            onConfirm: () => setPending(true),
          },
          h(
            'fieldset',
            { disabled: pending },
            h('input', { 'aria-label': 'Bucket name', defaultValue: 'photos' }),
          ),
          h(
            Popover,
            { open: popOpen, onOpenChange: setPopOpen },
            h(PopoverTrigger, { asChild: true }, h(Button, null, 'Pick help')),
            h(
              PopoverContent,
              null,
              h('input', { 'aria-label': 'Filter help', defaultValue: 'tips' }),
            ),
          ),
        ),
        h(Button, { id: 'toggle-pending', onClick: () => setPending((p) => !p) }, 'Toggle pending'),
        h(
          Button,
          { id: 'toggle-confirm-disabled', onClick: () => setConfirmDisabled((d) => !d) },
          'Toggle confirmDisabled',
        ),
        h(Button, { id: 'outside-trap-target' }, 'Outside'),
      );
    }

    render(h(Providers, null, h(FieldsetAndPopoverHarness)));
    const dialog = document.querySelector('[role="alertdialog"]')!;
    const outsideBtn = document.querySelector<HTMLButtonElement>('#outside-trap-target')!;

    // 1. Focus inside fieldset -> enable pending -> fieldset becomes disabled -> outside focus trapped.
    const fieldsetInput = dialog.querySelector<HTMLInputElement>(
      'input[aria-label="Bucket name"]',
    )!;
    fieldsetInput.focus();
    fireEvent.click(document.querySelector('#toggle-pending')!);
    outsideBtn.focus();
    assert.ok(
      dialog.contains(document.activeElement),
      'Inherited fieldset disabling must keep ConfirmDialog focus trap active',
    );

    // Clear pending and test confirmDisabled transition while Confirm is focused.
    fireEvent.click(document.querySelector('#toggle-pending')!);
    const confirmBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm'),
    )!;
    confirmBtn.focus();
    fireEvent.click(document.querySelector('#toggle-confirm-disabled')!);
    assert.equal(confirmBtn.disabled, true);
    outsideBtn.focus();
    assert.ok(
      dialog.contains(document.activeElement),
      'Toggling confirmDisabled must move focus off disabled Confirm so trap holds',
    );

    // 2. Open child Popover, focus its portaled input, then toggle pending -> Popover stays open.
    const popTrigger = Array.from(dialog.querySelectorAll('button')).find(
      (b) => b.textContent === 'Pick help',
    )!;
    fireEvent.click(popTrigger);
    const popInput = document.querySelector<HTMLInputElement>('input[aria-label="Filter help"]')!;
    assert.ok(popInput);
    popInput.focus();
    fireEvent.click(document.querySelector('#toggle-pending')!);
    assert.ok(
      document.querySelector('[data-slot="popover-content"]'),
      'Entering pending must not pull focus out of an open child Popover',
    );
    assert.ok(document.activeElement === popInput);
  });
});

function FragmentHost({ children }: { children?: ReactNode }): ReactElement {
  return h('div', null, children);
}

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

  it('renders responsive Sheet with scrollable container and localized close button', () => {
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
    assert.match(sheet.className, /overflow-y-auto/);
    assert.ok(sheet.querySelector('button[aria-label="Close"]'));
  });
});

describe('UIS-P2 ResponsiveDialog', () => {
  it('defaults open=true, omits aria-describedby without description, preserves draft across md, and restores opener focus on close', async () => {
    const openerRef = createRef<HTMLButtonElement>();
    const inputRef = createRef<HTMLInputElement>();

    function DraftHarness(): ReactElement {
      const [open, setOpen] = useState(false);
      const [draft, setDraft] = useState('initial');
      return h(
        FragmentHost,
        null,
        h(Button, { ref: openerRef, onClick: () => setOpen(true) }, 'Open modal'),
        open
          ? h(ResponsiveDialog, {
              title: 'Edit label',
              onClose: () => setOpen(false),
              footer: h(Button, null, 'Save'),
              children: h(Input, {
                ref: inputRef,
                'aria-label': 'Label',
                value: draft,
                onChange: (e) => setDraft(e.target.value),
              }),
            })
          : null,
      );
    }

    render(h(Providers, null, h(DraftHarness)));

    const opener = openerRef.current!;
    opener.focus();
    fireEvent.click(opener);

    const dialogElBefore = document.querySelector('[data-slot="responsive-dialog"]');
    assert.ok(dialogElBefore);
    assert.equal(dialogElBefore.getAttribute('aria-describedby'), null);
    assert.ok(dialogElBefore.querySelector('button[aria-label="Close"]'));

    const inputElBefore = inputRef.current!;
    assert.ok(inputElBefore);
    inputElBefore.focus();
    fireEvent.change(inputElBefore, { target: { value: 'edited draft' } });
    assert.ok(document.activeElement === inputElBefore);

    // Cross the md breakpoint: single mounted tree must keep the exact same DOM node, draft, and focus.
    act(() => {
      mediaController.setPhone(true);
    });

    const dialogElAfter = document.querySelector('[data-slot="responsive-dialog"]');
    assert.ok(dialogElAfter === dialogElBefore);
    assert.ok(inputRef.current === inputElBefore);
    assert.equal(inputElBefore.value, 'edited draft');
    assert.ok(document.activeElement === inputElBefore);

    // Closing via Escape restores focus to the opener.
    fireEvent.keyDown(dialogElAfter!, { key: 'Escape', bubbles: true });
    assert.equal(document.querySelector('[data-slot="responsive-dialog"]') === null, true);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.ok(document.activeElement === opener);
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
    assert.equal(row.querySelector('button[aria-expanded]') === null, true);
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
    assert.equal(document.querySelector('[data-slot="setting-row"]') === null, true);
    assert.ok(document.querySelector('input[aria-label="Interval"]'));

    // Cross to phone: renders disclosure button collapsed with summary value, unmounting children.
    act(() => {
      mediaController.setPhone(true);
    });

    const trigger = document.querySelector('button[aria-expanded]');
    assert.ok(trigger);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.match(trigger.textContent ?? '', /15/);
    assert.equal(document.querySelector('input[aria-label="Interval"]') === null, true);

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
    assert.equal(trigger.getAttribute('aria-disabled'), 'true');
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
          title: 'Interval',
          value: '60',
          defaultOpen: true,
          phoneOnly: false,
          children: h(Input, { 'aria-label': 'Interval' }),
        }),
        h(SettingRow, {
          title: 'Token',
          value: 'secret',
          autoFocus: true,
          phoneOnly: false,
          children: h(Input, { 'aria-label': 'Token' }),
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
    assert.equal(triggers.length, 4);
    assert.equal(triggers[0]?.getAttribute('aria-expanded'), 'true');
    assert.match(triggers[0]?.textContent ?? '', /Not set/);
    assert.equal(triggers[1]?.getAttribute('aria-expanded'), 'true');
    assert.equal(triggers[2]?.getAttribute('aria-expanded'), 'true');
    assert.equal(triggers[3]?.getAttribute('aria-expanded'), 'false');
  });
});

describe('UIS-P2 nested ConfirmDialog inside ResponsiveDialog', () => {
  it('restores focus to the parent dialog trigger when nested ConfirmDialog closes on Escape', async () => {
    const nestedOpenerRef = createRef<HTMLButtonElement>();

    function NestedHarness(): ReactElement {
      const [confirmOpen, setConfirmOpen] = useState(false);
      return h(
        FragmentHost,
        null,
        h(ResponsiveDialog, {
          open: true,
          title: 'Edit user',
          onClose: () => {},
          children: h(
            Button,
            { ref: nestedOpenerRef, onClick: () => setConfirmOpen(true) },
            'Revoke access',
          ),
        }),
        h(ConfirmDialog, {
          open: confirmOpen,
          onOpenChange: setConfirmOpen,
          title: 'Confirm revoke',
          confirmLabel: 'Revoke',
          onConfirm: () => {},
        }),
      );
    }

    render(h(Providers, null, h(NestedHarness)));

    const nestedOpener = nestedOpenerRef.current!;
    nestedOpener.focus();
    fireEvent.click(nestedOpener);

    const confirmDialog = document.querySelector('[role="alertdialog"]')!;
    assert.ok(confirmDialog);
    fireEvent.keyDown(confirmDialog, { key: 'Escape', bubbles: true });
    assert.equal(document.querySelector('[role="alertdialog"]') === null, true);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    assert.ok(
      document.activeElement === nestedOpener,
      'Nested ConfirmDialog must restore focus to its parent dialog opener',
    );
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

  it('renders desktop table, stacked mobile Cards, stacked skeleton Cards while loading, and empty state', () => {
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
    const mobileCards = document.querySelectorAll(
      '[data-slot="data-table-mobile"] [data-slot="card"]',
    );
    assert.equal(mobileCards.length, 1);
    assert.match(mobileCards[0]?.textContent ?? '', /Card: Alice/);

    // Loading state renders stacked skeleton Cards on mobile and skeleton TableRows on desktop.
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
      document.querySelectorAll('[data-slot="data-table-loading-mobile"] [data-slot="card"]')
        .length,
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

  it('renders anchored DropdownMenu on desktop (>= md) with keyboard-reachable footer links', () => {
    mountAccountMenu(false);
    const trigger = document.querySelector('button[aria-label="Account"]')!;
    assert.ok(trigger);

    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(trigger);

    const menu = document.querySelector('[role="menu"]')!;
    assert.ok(menu, 'Desktop AccountMenu should open Radix DropdownMenu');
    const items = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    assert.ok(items.some((el) => el.textContent?.includes('Settings')));
    assert.ok(items.some((el) => el.textContent?.includes('Administration')));
    assert.ok(items.some((el) => el.textContent?.includes('Sign out')));
    assert.match(menu.textContent ?? '', /alice@example\.com/);
    assert.match(menu.textContent ?? '', /Powered by Lukarn/);

    // Tab moves keyboard focus to the Changelog footer link inside DropdownMenuContent.
    items[0]!.focus();
    fireEvent.keyDown(items[0]!, { key: 'Tab', bubbles: true });
    const changelogLink = menu.querySelector('a[href="https://example.com/changelog"]');
    assert.ok(changelogLink);
    assert.ok(document.activeElement === changelogLink);
  });

  it('restores focus to desktop Account trigger when manual Install dialog closes on Escape', async () => {
    const originalUA = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent');
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)',
      configurable: true,
    });
    try {
      mountAccountMenu(false);
      const trigger = document.querySelector<HTMLButtonElement>('button[aria-label="Account"]')!;
      assert.ok(trigger);

      fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
      fireEvent.click(trigger);
      const installItem = Array.from(
        document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      ).find((el) => el.textContent?.includes('Install'));
      assert.ok(installItem, 'Manual Install item should appear on iPad desktop layout');

      installItem.focus();
      fireEvent.click(installItem);

      const installDialog = document.querySelector('[data-slot="responsive-dialog"]')!;
      assert.ok(installDialog, 'Install modal should open');

      fireEvent.keyDown(installDialog, { key: 'Escape', bubbles: true });
      assert.equal(document.querySelector('[data-slot="responsive-dialog"]') === null, true);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 15));
      });
      assert.ok(
        document.activeElement === trigger,
        'Closing manual Install dialog on desktop must restore focus to Account trigger',
      );

      // Opening and dismissing manual Install on phone must not break Escape focus return
      // when subsequently resizing to desktop and opening AccountMenu.
      cleanup();
      mountAccountMenu(true);
      const phoneTrigger = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Account"]',
      )!;
      fireEvent.click(phoneTrigger);
      const phoneInstallItem = Array.from(
        document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      ).find((el) => el.textContent?.includes('Install'))!;
      assert.ok(phoneInstallItem);
      fireEvent.click(phoneInstallItem);
      const phoneInstallDialog = document.querySelector('[data-slot="responsive-dialog"]')!;
      const phoneInstallClose = phoneInstallDialog.querySelector<HTMLButtonElement>(
        'button[aria-label="Close"]',
      )!;
      phoneInstallClose.focus();

      // Crossing md while manual Install dialog is open must keep the exact same DOM dialog and focus.
      act(() => {
        mediaController.setPhone(false);
      });
      const afterCrossDialog = document.querySelector('[data-slot="responsive-dialog"]')!;
      assert.ok(
        afterCrossDialog === phoneInstallDialog,
        'Crossing md with open AccountMenu Install dialog must preserve the single-tree dialog node',
      );
      assert.ok(
        document.activeElement === phoneInstallClose,
        'Crossing md with open AccountMenu Install dialog must keep focus intact',
      );
      fireEvent.keyDown(afterCrossDialog, { key: 'Escape', bubbles: true });

      const desktopTrigger = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Account"]',
      )!;
      desktopTrigger.focus();
      fireEvent.pointerDown(desktopTrigger, { button: 0, ctrlKey: false });
      fireEvent.click(desktopTrigger);
      const desktopMenu = document.querySelector('[role="menu"]')!;
      assert.ok(desktopMenu);
      fireEvent.keyDown(desktopMenu, { key: 'Escape', bubbles: true });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 15));
      });
      assert.ok(
        document.activeElement === desktopTrigger,
        'Resizing from phone manual Install to desktop AccountMenu must restore focus to trigger on Escape',
      );
    } finally {
      if (originalUA) {
        Object.defineProperty(Navigator.prototype, 'userAgent', originalUA);
      } else {
        delete (navigator as { userAgent?: string }).userAgent;
      }
    }
  });

  it('renders gesture Sheet with initial menu focus, arrow navigation, and clears state across md round trip', async () => {
    mountAccountMenu(true);
    const trigger = document.querySelector('button[aria-label="Account"]')!;
    assert.ok(trigger);
    fireEvent.click(trigger);

    const sheetDialog = document.querySelector('[role="dialog"][aria-label="Account"]')!;
    assert.ok(sheetDialog, 'Phone AccountMenu should render Sheet dialog labeled Account');
    assert.ok(sheetDialog.querySelector('button[aria-label="Close"]'));
    const items = Array.from(sheetDialog.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    assert.ok(document.activeElement === items[0], 'Initial focus moves into phone menuitem');

    fireEvent.keyDown(items[0]!, { key: 'ArrowDown', bubbles: true });
    assert.ok(document.activeElement === items[1]);
    fireEvent.keyDown(items[1]!, { key: 'End', bubbles: true });
    assert.ok(document.activeElement === items[items.length - 1]);
    fireEvent.keyDown(items[items.length - 1]!, { key: 'Home', bubbles: true });
    assert.ok(document.activeElement === items[0]);

    // Attempting to focus a background control while Sheet is open is redirected back inside.
    const bgButton = document.createElement('button');
    bgButton.textContent = 'Background';
    document.body.appendChild(bgButton);
    bgButton.focus();
    assert.ok(
      sheetDialog.contains(document.activeElement),
      'Phone AccountMenu Sheet must trap stray focus inside the modal dialog',
    );

    // Dismissing with Escape must restore focus to the Account trigger button (not body).
    fireEvent.keyDown(sheetDialog, { key: 'Escape', bubbles: true });
    assert.equal(document.querySelector('[role="dialog"][aria-label="Account"]') === null, true);
    assert.ok(
      document.activeElement === trigger,
      'Closing phone AccountMenu with Escape must restore focus to trigger',
    );

    // Selecting Sign out when logout fails (HTTP 500) must close sheet and restore focus to trigger.
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response('{}', { status: 500 });
    try {
      fireEvent.click(trigger);
      const signOutBtn = Array.from(
        document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      ).find((el) => el.textContent?.includes('Sign out'))!;
      assert.ok(signOutBtn);
      fireEvent.click(signOutBtn);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 15));
      });
      assert.equal(document.querySelector('[role="dialog"][aria-label="Account"]') === null, true);
      assert.ok(
        document.activeElement === trigger,
        'Selecting phone menu action must restore focus to trigger instead of dropping to body',
      );
    } finally {
      globalThis.fetch = originalFetch;
    }

    // Reopen, then cross to desktop and back: must not reopen the phone sheet.
    fireEvent.click(trigger);
    assert.ok(document.querySelector('[role="dialog"][aria-label="Account"]'));
    act(() => {
      mediaController.setPhone(false);
    });
    act(() => {
      mediaController.setPhone(false);
    });
    act(() => {
      mediaController.setPhone(true);
    });
    assert.equal(document.querySelector('[role="dialog"][aria-label="Account"]') === null, true);
  });
});

describe('UIS-P2 IconButton, portalContainer, and Lightbox key isolation', () => {
  it('portals IconButton tooltip directly into portalContainer and preserves DOM identity across hideTooltip toggles', () => {
    const portalHost = document.createElement('div');
    portalHost.className = 'theme-dark';
    document.body.appendChild(portalHost);
    const btnRef = createRef<HTMLButtonElement>();

    const view = render(
      h(
        Providers,
        null,
        h(IconButton, {
          ref: btnRef,
          label: 'Comments',
          surface: 'stage',
          badgeCount: 120,
          portalContainer: portalHost,
          children: h('span', null, 'C'),
        }),
      ),
    );

    const initialBtn = btnRef.current!;
    assert.ok(initialBtn);
    assert.match(initialBtn.textContent ?? '', /99\+/);

    // Focus IconButton directly: its own TooltipContent must portal into portalHost.
    act(() => {
      initialBtn.focus();
    });
    const tip = portalHost.querySelector('[data-slot="tooltip-content"]');
    assert.ok(tip, 'IconButton must portal its own TooltipContent into portalContainer');
    assert.match(tip.textContent ?? '', /Comments/);

    // Toggling hideTooltip must keep the exact same DOM node and keep focus.
    view.rerender(
      h(
        Providers,
        null,
        h(IconButton, {
          ref: btnRef,
          label: 'Comments',
          surface: 'stage',
          badgeCount: 120,
          hideTooltip: true,
          portalContainer: portalHost,
          children: h('span', null, 'C'),
        }),
      ),
    );
    assert.ok(btnRef.current === initialBtn);
    assert.ok(document.activeElement === initialBtn);
    assert.equal(portalHost.querySelector('[data-slot="tooltip-content"]') === null, true);

    // Blur while suppressed, then clear hideTooltip: tooltip must stay closed.
    const otherBtn = document.createElement('button');
    document.body.appendChild(otherBtn);
    otherBtn.focus();

    view.rerender(
      h(
        Providers,
        null,
        h(IconButton, {
          ref: btnRef,
          label: 'Comments',
          surface: 'stage',
          badgeCount: 120,
          hideTooltip: false,
          portalContainer: portalHost,
          children: h('span', null, 'C'),
        }),
      ),
    );
    assert.equal(portalHost.querySelector('[data-slot="tooltip-content"]') === null, true);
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

  it('delegates Escape from Toast back to the active open overlay and allows standalone Lightbox Escape', () => {
    const leakedKeys: string[] = [];
    const onWindowKeyDown = (event: KeyboardEvent) => {
      leakedKeys.push(event.key);
    };
    window.addEventListener('keydown', onWindowKeyDown);

    try {
      function OverlayHarness(): ReactElement {
        const [popoverOpen, setPopoverOpen] = useState(true);
        return h(
          FragmentHost,
          null,
          h(
            Popover,
            {
              open: popoverOpen,
              onOpenChange: setPopoverOpen,
            },
            h(PopoverTrigger, null, 'Pick'),
            h(PopoverContent, null, h('button', { type: 'button' }, 'Option')),
          ),
          // Closed ResponsiveDialog mounted after Popover must not steal Escape.
          h(ResponsiveDialog, {
            open: false,
            title: 'Closed',
            onClose: () => {},
            children: h('div', null, 'Hidden'),
          }),
          h(Toaster),
        );
      }

      const view = render(h(Providers, null, h(OverlayHarness)));

      act(() => {
        toast.success('Copied link');
      });

      assert.ok(document.querySelector('[data-slot="popover-content"]'));
      assert.ok(document.querySelector('[data-slot="toast"]'));

      // First Escape closes the active Popover (skipping closed ResponsiveDialog), keeps Toast, and never reaches window.
      fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
      assert.equal(document.querySelector('[data-slot="popover-content"]') === null, true);
      assert.deepEqual(leakedKeys, []);
      assert.ok(document.querySelector('[data-slot="toast"]'));

      // With no overlay open, standalone Toast Escape lets Lightbox window listener handle Escape.
      fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
      assert.deepEqual(leakedKeys, ['Escape']);
      leakedKeys.length = 0;

      view.rerender(
        h(
          Providers,
          null,
          h(ConfirmDialog, {
            open: true,
            onOpenChange: () => {},
            title: 'Deleting',
            confirmLabel: 'Delete',
            pending: true,
            onConfirm: () => {},
          }),
          h(Toaster),
        ),
      );

      act(() => {
        toast.error('Retry');
      });

      // Pending ConfirmDialog + active Toast: Escape stays locked and never reaches window.
      fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
      assert.deepEqual(leakedKeys, []);
      assert.ok(document.querySelector('[role="alertdialog"]'));
      assert.ok(document.querySelector('[data-slot="toast"]'));
    } finally {
      window.removeEventListener('keydown', onWindowKeyDown);
    }
  });

  it('closes only Select listbox (not enclosing ResponsiveDialog) when Toast is active, and tracks portalContainer reorder', () => {
    const portalA = document.createElement('div');
    const portalB = document.createElement('div');
    document.body.append(portalA, portalB);

    function SelectInDialogHarness(): ReactElement {
      const [dialogOpen, setDialogOpen] = useState(true);
      return h(
        FragmentHost,
        null,
        h(ResponsiveDialog, {
          open: dialogOpen,
          title: 'Choose role',
          onClose: () => setDialogOpen(false),
          children: h(
            Select,
            { defaultValue: 'viewer' },
            h(SelectTrigger, { 'aria-label': 'Role' }, h(SelectValue, null)),
            h(
              SelectContent,
              null,
              h(SelectItem, { value: 'viewer' }, 'Viewer'),
              h(SelectItem, { value: 'admin' }, 'Admin'),
            ),
          ),
        }),
        h(Toaster),
      );
    }

    const view = render(h(Providers, null, h(SelectInDialogHarness)));
    const trigger = document.querySelector('[role="combobox"]')!;
    fireEvent.keyDown(trigger, { key: 'ArrowDown', bubbles: true });
    assert.ok(document.querySelector('[role="listbox"]'));

    act(() => {
      toast.success('Updated');
    });

    // First Escape closes only the Select listbox while keeping ResponsiveDialog open.
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(document.querySelector('[role="listbox"]') === null, true);
    assert.ok(
      document.querySelector('[data-slot="responsive-dialog"]'),
      'Enclosing ResponsiveDialog must stay open after closing Select with Toast active',
    );

    // Next Escape closes ResponsiveDialog.
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(document.querySelector('[data-slot="responsive-dialog"]') === null, true);

    // No-op portal change on A (omitted -> null) must keep B topmost.
    toast.dismiss();
    let noopOpenA = true;
    let noopOpenB = true;
    const renderNoopPortalDialogs = (containerA?: HTMLElement | null) =>
      view.rerender(
        h(
          Providers,
          null,
          h(ResponsiveDialog, {
            open: noopOpenA,
            title: 'Noop Dialog A',
            portalContainer: containerA,
            onClose: () => {
              noopOpenA = false;
            },
            children: h('div', null, 'A'),
          }),
          h(ResponsiveDialog, {
            open: noopOpenB,
            title: 'Noop Dialog B',
            onClose: () => {
              noopOpenB = false;
            },
            children: h('div', null, 'B'),
          }),
          h(Toaster),
        ),
      );

    renderNoopPortalDialogs(undefined);
    renderNoopPortalDialogs(null);
    act(() => {
      toast.success('Active');
    });
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(noopOpenB, false, 'Topmost Dialog B closes when A has no-op portal change');
    assert.equal(noopOpenA, true, 'Dialog A must remain open below Dialog B');

    // Reorder test: Dialog A mounted before Dialog B, then A moves to portalB -> A becomes topmost.
    toast.dismiss();
    let openA = true;
    let openB = true;
    const renderDialogs = (containerA: HTMLElement) =>
      view.rerender(
        h(
          Providers,
          null,
          h(ResponsiveDialog, {
            open: openA,
            title: 'Dialog A',
            portalContainer: containerA,
            onClose: () => {
              openA = false;
            },
            children: h('div', null, 'A'),
          }),
          h(ResponsiveDialog, {
            open: openB,
            title: 'Dialog B',
            portalContainer: portalA,
            onClose: () => {
              openB = false;
            },
            children: h('div', null, 'B'),
          }),
          h(Toaster),
        ),
      );

    renderDialogs(portalA);
    renderDialogs(portalB);
    act(() => {
      toast.success('Active');
    });

    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(
      openB,
      false,
      'Dialog B must remain topmost when background Dialog A swaps portalContainer',
    );
    assert.equal(openA, true, 'Dialog A must remain open underneath foreground Dialog B');

    // Explicit-portal Dialog moving containers while nested default-portal Select is open keeps Select on top.
    toast.dismiss();
    cleanup();
    let concurrentDialogOpen = true;
    let concurrentSelectOpen = true;
    const renderConcurrent = (container: HTMLElement) =>
      h(
        Providers,
        null,
        h(ResponsiveDialog, {
          open: concurrentDialogOpen,
          title: 'Host Dialog',
          portalContainer: container,
          onClose: () => {
            concurrentDialogOpen = false;
          },
          children: h(
            Select,
            {
              open: concurrentSelectOpen,
              onOpenChange: (next) => {
                concurrentSelectOpen = next;
              },
              defaultValue: 'viewer',
            },
            h(SelectTrigger, { 'aria-label': 'Concurrent role' }, h(SelectValue, null)),
            h(
              SelectContent,
              null,
              h(SelectItem, { value: 'viewer' }, 'Viewer'),
              h(SelectItem, { value: 'admin' }, 'Admin'),
            ),
          ),
        }),
        h(Toaster),
      );

    const concurrentView = render(renderConcurrent(portalA));
    concurrentView.rerender(renderConcurrent(portalB));
    act(() => {
      toast.success('Concurrent');
    });
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(
      concurrentSelectOpen,
      false,
      'Child Select must receive Escape before enclosing ResponsiveDialog even after parent portal move',
    );
    assert.equal(concurrentDialogOpen, true, 'Enclosing ResponsiveDialog must stay open');

    // Concurrent default-portal ResponsiveDialog + explicit-portal Popover:
    // Both native Escape (no toast) and Toast-delegated Escape close child Popover first,
    // and nested Popover inside body-level portalHost stays visible to assistive technology.
    toast.dismiss();
    cleanup();
    let parentDlgOpen = true;
    let explicitPopOpen = true;
    function DefaultParentPopoverHarness({ withToaster }: { withToaster: boolean }): ReactElement {
      const [dlgOpen, setDlgOpen] = useState(true);
      const [popOpen, setPopOpen] = useState(true);
      parentDlgOpen = dlgOpen;
      explicitPopOpen = popOpen;
      return h(
        FragmentHost,
        null,
        h(ResponsiveDialog, {
          open: dlgOpen,
          title: 'Default Parent',
          onClose: () => {
            parentDlgOpen = false;
            setDlgOpen(false);
          },
          children: h(
            Popover,
            {
              open: popOpen,
              onOpenChange: (next) => {
                explicitPopOpen = next;
                setPopOpen(next);
              },
            },
            h(PopoverTrigger, null, 'Pop'),
            h(
              PopoverContent,
              { portalContainer: portalA },
              h('button', { type: 'button' }, 'Inside Popover'),
            ),
          ),
        }),
        withToaster ? h(Toaster) : null,
      );
    }

    render(h(Providers, null, h(DefaultParentPopoverHarness, { withToaster: false })));
    assert.ok(
      screen.getByRole('button', { name: 'Inside Popover' }),
      'Nested Popover in body-level portalHost must stay reachable by ARIA role queries while dialog is open',
    );
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(
      explicitPopOpen,
      false,
      'Without Toast, Escape must close child Popover before enclosing ResponsiveDialog',
    );
    assert.equal(parentDlgOpen, true, 'Without Toast, enclosing ResponsiveDialog stays open');
    assert.equal(portalA.getAttribute('aria-hidden'), 'true');

    // Same hierarchy with Toast active: child Popover closes first, parent Dialog stays open.
    cleanup();
    render(h(Providers, null, h(DefaultParentPopoverHarness, { withToaster: true })));
    act(() => {
      toast.success('Parent second');
    });
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(
      explicitPopOpen,
      false,
      'With Toast, Escape must close child Popover before enclosing ResponsiveDialog',
    );
    assert.equal(parentDlgOpen, true, 'With Toast, enclosing ResponsiveDialog stays open');

    // Separate-branch foreground Dialog B must close before an open Select inside background Dialog A.
    toast.dismiss();
    cleanup();
    let bgDialogOpen = true;
    let bgSelectOpen = true;
    let fgDialogOpen = false;
    const renderTwoBranches = () =>
      h(
        Providers,
        null,
        h(ResponsiveDialog, {
          open: bgDialogOpen,
          title: 'Background Dialog',
          onClose: () => {
            bgDialogOpen = false;
          },
          children: h(
            Select,
            {
              open: bgSelectOpen,
              onOpenChange: (next) => {
                bgSelectOpen = next;
              },
              defaultValue: 'viewer',
            },
            h(SelectTrigger, { 'aria-label': 'Background role' }, h(SelectValue, null)),
            h(
              SelectContent,
              null,
              h(SelectItem, { value: 'viewer' }, 'Viewer'),
              h(SelectItem, { value: 'admin' }, 'Admin'),
            ),
          ),
        }),
        h(ResponsiveDialog, {
          open: fgDialogOpen,
          title: 'Foreground Dialog',
          onClose: () => {
            fgDialogOpen = false;
          },
          children: h('div', null, 'Foreground'),
        }),
        h(Toaster),
      );

    const twoBranchView = render(renderTwoBranches());
    fgDialogOpen = true;
    twoBranchView.rerender(renderTwoBranches());
    act(() => {
      toast.success('Branch toast');
    });
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(fgDialogOpen, false, 'Foreground Dialog B must receive Escape');
    assert.equal(bgSelectOpen, true, 'Background Select inside Dialog A must stay open');
    assert.equal(bgDialogOpen, true, 'Background Dialog A must stay open');

    // Concurrent mount of default-portal Dialog A and explicit-portal Dialog B:
    // Both portals mount in Commit 1 in JSX order -> Dialog B is topmost with and without Toast.
    toast.dismiss();
    cleanup();
    let mixOpenA = true;
    let mixOpenB = true;
    const explicitHost = document.createElement('div');
    document.body.appendChild(explicitHost);
    render(
      h(
        Providers,
        null,
        h(ResponsiveDialog, {
          open: mixOpenA,
          title: 'Mixed Default A',
          onClose: () => {
            mixOpenA = false;
          },
          children: h('div', null, 'Default A'),
        }),
        h(ResponsiveDialog, {
          open: mixOpenB,
          title: 'Mixed Explicit B',
          portalContainer: explicitHost,
          onClose: () => {
            mixOpenB = false;
          },
          children: h('div', null, 'Explicit B'),
        }),
        h(Toaster),
      ),
    );
    act(() => {
      toast.success('Mixed portal');
    });
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(
      mixOpenB,
      false,
      'Toast Escape must match Radix Commit-1 layer order when default and explicit portals mount together',
    );
    assert.equal(mixOpenA, true, 'Earlier default-portal Dialog A must stay open');
  });

  it('respects DropdownMenuSub cancellable onEscapeKeyDown with active Toast', () => {
    let cancelSubEscape = true;
    let subEscapeCount = 0;

    function SubmenuHarness(): ReactElement {
      const [menuOpen, setMenuOpen] = useState(true);
      const [subOpen, setSubOpen] = useState(false);

      return h(
        FragmentHost,
        null,
        h(
          DropdownMenu,
          { open: menuOpen, onOpenChange: setMenuOpen },
          h(DropdownMenuTrigger, { asChild: true }, h(Button, null, 'Actions')),
          h(
            DropdownMenuContent,
            null,
            h(
              DropdownMenuSub,
              { open: subOpen, onOpenChange: setSubOpen },
              h(DropdownMenuSubTrigger, { onClick: () => setSubOpen(true) }, 'More'),
              h(
                DropdownMenuSubContent,
                {
                  onEscapeKeyDown: (event) => {
                    subEscapeCount += 1;
                    if (cancelSubEscape) {
                      event.preventDefault();
                    }
                  },
                },
                h(DropdownMenuItem, null, 'Nested action'),
              ),
            ),
          ),
        ),
        h(Toaster),
      );
    }

    render(h(Providers, null, h(SubmenuHarness)));

    const subTrigger = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
      (el) => el.textContent?.includes('More'),
    )!;
    assert.ok(subTrigger);
    fireEvent.click(subTrigger);
    assert.ok(document.querySelector('[data-slot="dropdown-menu-sub-content"]'));

    act(() => {
      toast.success('Submenu toast');
    });

    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(subEscapeCount, 1);
    assert.ok(
      document.querySelector('[data-slot="dropdown-menu-sub-content"]'),
      'preventDefault on submenu Escape must keep submenu open',
    );
    assert.ok(
      document.querySelector('[data-slot="dropdown-menu-content"]'),
      'preventDefault on submenu Escape must keep parent menu open',
    );

    cancelSubEscape = false;
    fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true });
    assert.equal(subEscapeCount, 2);
    assert.equal(document.querySelector('[data-slot="dropdown-menu-content"]') === null, true);
  });

  it('supports asChild on overlay contents, triggers, and menu items without Slot errors or losing close controls', () => {
    render(
      h(
        Providers,
        null,
        h(
          Popover,
          { open: true },
          h(PopoverTrigger, null, 'Trigger'),
          h(PopoverContent, { asChild: true }, h('section', null, 'Popover Panel')),
        ),
      ),
    );
    assert.match(document.body.textContent ?? '', /Popover Panel/);

    cleanup();

    render(
      h(
        Providers,
        null,
        h(
          DropdownMenu,
          { open: true },
          h(DropdownMenuTrigger, null, 'Menu'),
          h(
            DropdownMenuContent,
            { asChild: true },
            h(
              'div',
              null,
              h(
                DropdownMenuCheckboxItem,
                { asChild: true, checked: true },
                h('button', { type: 'button' }, 'Dark item'),
              ),
              h(
                DropdownMenuRadioGroup,
                { value: 'a' },
                h(
                  DropdownMenuRadioItem,
                  { asChild: true, value: 'a' },
                  h('button', { type: 'button' }, 'Radio A'),
                ),
              ),
              h(
                DropdownMenuSub,
                { open: true },
                h(
                  DropdownMenuSubTrigger,
                  { asChild: true },
                  h('button', { type: 'button' }, 'More'),
                ),
                h(DropdownMenuSubContent, { asChild: true }, h('section', null, 'Sub Panel')),
              ),
            ),
          ),
        ),
        h(
          AlertDialog,
          { open: true },
          h(AlertDialogContent, { asChild: true }, h('section', null, 'Alert Panel')),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { asChild: true },
            h('section', null, h(DialogTitle, null, 'Slotted Dlg'), 'Dialog Panel'),
          ),
        ),
        h(
          Sheet,
          { open: true },
          h(
            SheetContent,
            { asChild: true, side: 'right' },
            h('section', null, h(SheetTitle, null, 'Slotted Sheet'), 'Sheet Panel'),
          ),
        ),
      ),
    );

    assert.match(document.body.textContent ?? '', /Dark item/);
    assert.match(document.body.textContent ?? '', /Radio A/);
    assert.match(document.body.textContent ?? '', /Sub Panel/);
    assert.match(document.body.textContent ?? '', /Alert Panel/);
    assert.match(document.body.textContent ?? '', /Dialog Panel/);
    assert.match(document.body.textContent ?? '', /Sheet Panel/);
    assert.ok(
      document.querySelector('[data-slot="dialog-content"] button[aria-label="Close"]'),
      'asChild DialogContent with default showCloseButton keeps localized Close control',
    );
    assert.ok(
      document.querySelector('[data-slot="sheet-content"] button[aria-label="Close"]'),
      'asChild SheetContent with default showCloseButton keeps localized Close control',
    );
  });

  it('preserves accessibility visibility across shared portal hosts, multiple popovers, and nested default modals', () => {
    // 1. Concurrent default-portaled ResponsiveDialog + nested default-portaled Dialog:
    //    nested Dialog and its focused control stay discoverable by ARIA role queries.
    render(
      h(
        Providers,
        null,
        h(ResponsiveDialog, {
          open: true,
          title: 'Outer Default',
          onClose: () => {},
          children: h(
            Dialog,
            { open: true },
            h(
              DialogContent,
              null,
              h(DialogTitle, null, 'Inner Default'),
              h('button', { type: 'button' }, 'Inside Nested'),
            ),
          ),
        }),
      ),
    );
    assert.ok(
      screen.getByRole('button', { name: 'Inside Nested' }),
      'Nested default-portaled Dialog mounted concurrently must stay exposed to ARIA role queries',
    );

    // 2. Shared body-level <main> containing a page button AND serving as portalContainer for Popover1 + Popover2:
    //    background page button stays hidden while modal is open, AND closing Popover1 leaves Popover2 exposed.
    cleanup();
    const sharedMain = document.createElement('main');
    const bgBtn = document.createElement('button');
    bgBtn.type = 'button';
    bgBtn.textContent = 'Background Page Action';
    sharedMain.appendChild(bgBtn);
    document.body.appendChild(sharedMain);

    function SharedHostHarness(): ReactElement {
      const [pop1Open, setPop1Open] = useState(true);
      const [pop2Open, setPop2Open] = useState(true);
      return h(
        FragmentHost,
        null,
        h(ResponsiveDialog, {
          open: true,
          title: 'Modal Host',
          onClose: () => {},
          children: h(
            FragmentHost,
            null,
            h(
              Popover,
              { open: pop1Open, onOpenChange: setPop1Open },
              h(PopoverTrigger, null, 'T1'),
              h(
                PopoverContent,
                {
                  portalContainer: sharedMain,
                  onInteractOutside: (e) => e.preventDefault(),
                  onCloseAutoFocus: (e) => e.preventDefault(),
                },
                h('button', { type: 'button' }, 'First Popover Btn'),
              ),
            ),
            h(
              Popover,
              { open: pop2Open, onOpenChange: setPop2Open },
              h(PopoverTrigger, null, 'T2'),
              h(
                PopoverContent,
                {
                  portalContainer: sharedMain,
                  onInteractOutside: (e) => e.preventDefault(),
                },
                h('button', { type: 'button' }, 'Second Popover Btn'),
              ),
            ),
          ),
        }),
        h(Button, { id: 'close-pop-1', onClick: () => setPop1Open(false) }, 'Close P1'),
      );
    }

    render(h(Providers, null, h(SharedHostHarness)));
    assert.ok(screen.getByRole('button', { name: 'First Popover Btn' }));
    assert.ok(screen.getByRole('button', { name: 'Second Popover Btn' }));
    assert.equal(
      screen.queryByRole('button', { name: 'Background Page Action' }) === null,
      true,
      'Background control inside shared portalContainer must stay aria-hidden while modal is active',
    );

    const secondBtn = screen.getByRole('button', { name: 'Second Popover Btn' });
    secondBtn.focus();
    fireEvent.click(document.querySelector('#close-pop-1')!);
    assert.ok(
      screen.getByRole('button', { name: 'Second Popover Btn' }),
      'Closing first popover in shared host must not hide surviving second popover',
    );
    assert.equal(screen.queryByRole('button', { name: 'Background Page Action' }) === null, true);
  });

  it('invokes React 19 callback ref cleanup functions on PopoverContent and DialogContent unmount', () => {
    const events: string[] = [];
    const popRef = (node: HTMLElement | null) => {
      events.push(node ? 'pop-mount' : 'pop-null');
      if (node) {
        return () => {
          events.push('pop-cleanup');
        };
      }
      return undefined;
    };
    const dlgRef = (node: HTMLElement | null) => {
      events.push(node ? 'dlg-mount' : 'dlg-null');
      if (node) {
        return () => {
          events.push('dlg-cleanup');
        };
      }
      return undefined;
    };

    const view = render(
      h(
        Providers,
        null,
        h(
          Popover,
          { open: true },
          h(PopoverTrigger, null, 'Trigger'),
          h(PopoverContent, { ref: popRef }, 'Body'),
        ),
        h(
          Dialog,
          { open: true },
          h(DialogContent, { ref: dlgRef }, h(DialogTitle, null, 'Title'), 'Body'),
        ),
      ),
    );
    view.unmount();

    assert.deepEqual(events, ['pop-mount', 'dlg-mount', 'pop-cleanup', 'dlg-cleanup']);
  });

  it('masks dynamic controls added to a revealed shared portal host and hides parent dialogs under modal child menus/popovers/selects', async () => {
    const sharedMain = document.createElement('main');
    document.body.appendChild(sharedMain);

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
            h(DialogTitle, null, 'Host Modal'),
            h(
              Popover,
              { open: true },
              h(PopoverTrigger, null, 'Trigger'),
              h(
                PopoverContent,
                { portalContainer: sharedMain },
                h(Button, null, 'Nested Popover Control'),
              ),
            ),
          ),
        ),
      ),
    );

    const lateBtn = document.createElement('button');
    lateBtn.type = 'button';
    lateBtn.textContent = 'Late Appended Action';
    sharedMain.appendChild(lateBtn);
    await act(async () => {
      await Promise.resolve();
    });

    assert.ok(
      screen.getByRole('button', { name: 'Nested Popover Control' }),
      'Nested overlay inside shared portal host stays reachable',
    );
    assert.equal(
      screen.queryByRole('button', { name: 'Late Appended Action' }) === null,
      true,
      'Controls appended to a revealed shared portal host while modal is open must stay hidden from AT',
    );

    cleanup();

    const renderWithChild = (child: ReactElement) =>
      h(
        Providers,
        null,
        h(ResponsiveDialog, {
          open: true,
          title: 'Parent Dialog',
          onClose: () => {},
          children: h('div', null, h(Button, null, 'Parent Dialog Action'), child),
        }),
      );

    render(
      renderWithChild(
        h(
          Popover,
          { open: true, modal: true },
          h(PopoverTrigger, null, 'Open modal popover'),
          h(PopoverContent, null, h(Button, null, 'Modal Popover Action')),
        ),
      ),
    );
    assert.ok(screen.getByRole('button', { name: 'Modal Popover Action' }));
    assert.equal(
      screen.queryByRole('button', { name: 'Parent Dialog Action' }) === null,
      true,
      'Modal Popover inside ResponsiveDialog must hide parent dialog controls',
    );

    cleanup();

    render(
      renderWithChild(
        h(
          DropdownMenu,
          { open: true },
          h(DropdownMenuTrigger, { asChild: true }, h(Button, null, 'Open menu')),
          h(DropdownMenuContent, null, h(DropdownMenuItem, null, 'Modal Menu Item')),
        ),
      ),
    );
    assert.ok(screen.getByRole('menuitem', { name: 'Modal Menu Item' }));
    assert.equal(
      screen.queryByRole('button', { name: 'Parent Dialog Action' }) === null,
      true,
      'Default modal DropdownMenu inside ResponsiveDialog must hide parent dialog controls',
    );

    cleanup();

    render(
      renderWithChild(
        h(
          Select,
          { open: true, defaultValue: 'a' },
          h(SelectTrigger, { 'aria-label': 'Nested role' }, h(SelectValue, null)),
          h(SelectContent, null, h(SelectItem, { value: 'a' }, 'Option A')),
        ),
      ),
    );
    assert.ok(screen.getByRole('option', { name: 'Option A' }));
    assert.equal(
      screen.queryByRole('button', { name: 'Parent Dialog Action' }) === null,
      true,
      'Select inside ResponsiveDialog must hide parent dialog controls',
    );
  });

  it('attaches the new DOM node to ref B when DialogContent changes callback ref and portalContainer together', () => {
    const hostA = document.createElement('div');
    const hostB = document.createElement('div');
    document.body.append(hostA, hostB);

    const log: string[] = [];
    const attachedA: HTMLElement[] = [];
    const attachedB: HTMLElement[] = [];

    const refA = (node: HTMLElement | null) => {
      if (node) {
        attachedA.push(node);
        log.push('A-mount');
        return () => {
          log.push('A-cleanup');
        };
      }
      log.push('A-null');
      return undefined;
    };
    const refB = (node: HTMLElement | null) => {
      if (node) {
        attachedB.push(node);
        log.push('B-mount');
        return () => {
          log.push('B-cleanup');
        };
      }
      log.push('B-null');
      return undefined;
    };

    const view = render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: hostA, ref: refA },
            h(DialogTitle, null, 'Move Ref'),
            'Body',
          ),
        ),
      ),
    );

    view.rerender(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: hostB, ref: refB },
            h(DialogTitle, null, 'Move Ref'),
            'Body',
          ),
        ),
      ),
    );

    assert.deepEqual(log, ['A-mount', 'A-cleanup', 'B-mount']);
    assert.equal(attachedA.length, 1);
    assert.equal(attachedB.length, 1);
    assert.ok(attachedA[0] === attachedB[0]);
    assert.equal(hostA.contains(attachedB[0]!), false);
    assert.equal(hostB.contains(attachedB[0]!), true);

    view.unmount();
    assert.deepEqual(log, ['A-mount', 'A-cleanup', 'B-mount', 'B-cleanup']);
  });

  it('restores detached masked controls on modal close, re-masks attribute mutations and inline SVGs in shared hosts, and keeps sibling Popover hidden outside nested modal Dialog', async () => {
    const sharedHost = document.createElement('main');
    const initiallyVisibleBtn = document.createElement('button');
    initiallyVisibleBtn.type = 'button';
    initiallyVisibleBtn.textContent = 'Detachable Shared Action';

    const initiallyHiddenBtn = document.createElement('button');
    initiallyHiddenBtn.type = 'button';
    initiallyHiddenBtn.textContent = 'Attribute Toggled Action';
    initiallyHiddenBtn.setAttribute('aria-hidden', 'true');

    const bgSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    bgSvg.setAttribute('role', 'img');
    bgSvg.setAttribute('aria-label', 'Background diagram');

    sharedHost.append(initiallyVisibleBtn, initiallyHiddenBtn, bgSvg);
    document.body.appendChild(sharedHost);

    const view = render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Host Dialog'),
            h(
              Popover,
              { open: true },
              h(PopoverTrigger, null, 'Open'),
              h(
                PopoverContent,
                { portalContainer: sharedHost },
                h(Button, null, 'Inside Shared Pop'),
              ),
            ),
          ),
        ),
      ),
    );

    assert.ok(screen.getByRole('button', { name: 'Inside Shared Pop' }));
    assert.equal(screen.queryByRole('img', { name: 'Background diagram' }) === null, true);
    assert.equal(screen.queryByRole('button', { name: 'Detachable Shared Action' }) === null, true);

    initiallyHiddenBtn.setAttribute('aria-hidden', 'false');
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      screen.queryByRole('button', { name: 'Attribute Toggled Action' }) === null,
      true,
      'Attribute-only reveal inside revealed shared portal host must be re-masked while modal is open',
    );

    // Detach the masked button before the modal closes, then reattach after unmount.
    sharedHost.removeChild(initiallyVisibleBtn);
    view.unmount();
    sharedHost.appendChild(initiallyVisibleBtn);
    assert.ok(
      screen.getByRole('button', { name: 'Detachable Shared Action' }),
      'Detached masked control must be restored on modal close before later reattach',
    );
    assert.ok(screen.getByRole('img', { name: 'Background diagram' }));

    cleanup();

    const extHost = document.createElement('aside');
    const bgOutsideBtn = document.createElement('button');
    bgOutsideBtn.type = 'button';
    bgOutsideBtn.textContent = 'Outside Background Control';
    document.body.append(extHost, bgOutsideBtn);

    let nestedModalOpen = false;
    let siblingPopOpen = false;
    const renderModalAndSibling = () =>
      h(
        Providers,
        null,
        h(ResponsiveDialog, {
          open: true,
          title: 'Outer Responsive',
          onClose: () => {},
          children: h(
            'div',
            null,
            nestedModalOpen
              ? h(
                  Dialog,
                  {
                    open: true,
                    onOpenChange: (next) => {
                      nestedModalOpen = next;
                    },
                  },
                  h(
                    DialogContent,
                    null,
                    h(DialogTitle, null, 'Active Nested Modal'),
                    h(Button, null, 'Nested Modal Action'),
                  ),
                )
              : null,
            siblingPopOpen
              ? h(
                  Popover,
                  {
                    open: true,
                    onOpenChange: (next) => {
                      siblingPopOpen = next;
                    },
                  },
                  h(PopoverTrigger, null, 'Sibling trigger'),
                  h(
                    PopoverContent,
                    { portalContainer: extHost },
                    h(Button, null, 'Sibling Popover Action'),
                  ),
                )
              : null,
          ),
        }),
      );

    const siblingView = render(renderModalAndSibling());
    nestedModalOpen = true;
    siblingPopOpen = true;
    siblingView.rerender(renderModalAndSibling());

    assert.ok(screen.getByRole('button', { name: 'Nested Modal Action' }));
    assert.equal(
      screen.queryByRole('button', { name: 'Sibling Popover Action' }) === null,
      true,
      'Sibling non-modal Popover outside the active nested modal must remain hidden from AT',
    );
    assert.ok(
      document.activeElement?.closest('[data-slot="dialog-content"]') !== null,
      'Focus must stay inside active nested modal Dialog instead of sibling Popover',
    );

    // FocusScope trap on active nested Dialog must stay active: focusing background button pulls back.
    bgOutsideBtn.focus();
    assert.ok(
      document.activeElement?.closest('[data-slot="dialog-content"]') !== null,
      'Programmatic focus on background button must be trapped back inside active nested Dialog',
    );

    // Escape must close the active nested Dialog rather than the hidden sibling Popover.
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape', bubbles: true });
    assert.equal(nestedModalOpen, false, 'Escape must dismiss active nested modal Dialog');
    assert.equal(siblingPopOpen, true, 'Hidden sibling Popover must not intercept Dialog Escape');

    siblingView.rerender(renderModalAndSibling());
    assert.ok(
      screen.getByRole('button', { name: 'Sibling Popover Action' }),
      'Sibling Popover becomes visible once blocking nested modal Dialog closes',
    );
  });

  it('masks late-appended portal hosts, allows toast announcements during modals, opens child dialogs inside nonmodal overlays, and preserves app-owned aria-hidden', async () => {
    let dialogOpen = true;
    let openSiblingPop = false;
    let openNestedPop = false;
    let dynamicHost: HTMLElement | null = null;

    const renderLateHarness = () =>
      h(
        Providers,
        null,
        h(
          Dialog,
          {
            open: dialogOpen,
            onOpenChange: (next) => {
              dialogOpen = next;
            },
          },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Primary Modal'),
            h(Button, null, 'Primary Modal Action'),
            openNestedPop && dynamicHost
              ? h(
                  Popover,
                  { open: true },
                  h(PopoverTrigger, null, 'Nested in late host'),
                  h(
                    PopoverContent,
                    { portalContainer: dynamicHost },
                    h(Button, null, 'Allowed Late Host Action'),
                  ),
                )
              : null,
          ),
        ),
        openSiblingPop && dynamicHost
          ? h(
              Popover,
              { open: true },
              h(PopoverTrigger, null, 'Late sibling'),
              h(
                PopoverContent,
                { portalContainer: dynamicHost },
                h(Button, null, 'Late Sibling Popover Action'),
              ),
            )
          : null,
        h(Toaster),
      );

    const lateView = render(renderLateHarness());

    // Toast live-region announcer under document.body must stay discoverable while modal is open.
    act(() => {
      toast.error('Action failed');
    });
    const announcerDeadline = Date.now() + 500;
    while (Date.now() < announcerDeadline) {
      const currentStatus = screen.queryByRole('status');
      if (currentStatus && /Action failed/.test(currentStatus.textContent ?? '')) {
        break;
      }
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 15));
      });
    }
    const statusAnnouncer = screen.getByRole('status');
    assert.match(statusAnnouncer.textContent ?? '', /Action failed/);

    // Append a brand-new host after modal open, toggle aria-hidden="false", and mount Popovers.
    dynamicHost = document.createElement('main');
    const unrelatedBtn = document.createElement('button');
    unrelatedBtn.type = 'button';
    unrelatedBtn.textContent = 'Unrelated Late Host Button';
    dynamicHost.appendChild(unrelatedBtn);
    document.body.appendChild(dynamicHost);

    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      screen.queryByRole('button', { name: 'Unrelated Late Host Button' }) === null,
      true,
      'Portal host appended to document.body after modal open must be masked',
    );

    // Toggling aria-hidden="false" on the late body host while modal stays open must re-mask it.
    dynamicHost.setAttribute('aria-hidden', 'false');
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      screen.queryByRole('button', { name: 'Unrelated Late Host Button' }) === null,
      true,
      'Attribute reveal on late body host while modal is open must stay masked',
    );

    // Mount a hidden sibling Popover in dynamicHost -> remains masked.
    openSiblingPop = true;
    lateView.rerender(renderLateHarness());
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      screen.queryByRole('button', { name: 'Late Sibling Popover Action' }) === null,
      true,
      'Sibling Popover mounted into a late host behind open Dialog must remain hidden',
    );

    // Also allow a nested Popover inside the Dialog targeting dynamicHost while masking unrelatedBtn.
    openSiblingPop = false;
    openNestedPop = true;
    lateView.rerender(renderLateHarness());
    await act(async () => {
      await Promise.resolve();
    });
    assert.ok(
      screen.getByRole('button', { name: 'Allowed Late Host Action' }),
      'Nested Popover opened inside late host must be discoverable',
    );
    assert.equal(
      screen.queryByRole('button', { name: 'Unrelated Late Host Button' }) === null,
      true,
      'Background button inside revealed late host must remain masked',
    );

    // On a late host masked as a direct body child, setting aria-hidden="true" then immediately
    // closing the modal preserves the app-owned attribute even before observer microtasks run.
    cleanup();
    toast.dismiss();
    dialogOpen = true;
    const renderSimpleModal = () =>
      h(
        Providers,
        null,
        h(
          Dialog,
          {
            open: dialogOpen,
            onOpenChange: (next) => {
              dialogOpen = next;
            },
          },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Simple Modal'),
            h(Button, null, 'Simple Action'),
          ),
        ),
      );
    const bodyHostView = render(renderSimpleModal());
    const appLateHost = document.createElement('main');
    const appLateBtn = document.createElement('button');
    appLateBtn.type = 'button';
    appLateBtn.textContent = 'App Late Body Control';
    appLateHost.appendChild(appLateBtn);
    document.body.appendChild(appLateHost);
    await act(async () => {
      await Promise.resolve();
    });
    appLateHost.setAttribute('aria-hidden', 'true');
    dialogOpen = false;
    bodyHostView.rerender(renderSimpleModal());
    assert.equal(
      screen.queryByRole('button', { name: 'App Late Body Control' }) === null,
      true,
      'App-owned aria-hidden="true" on late body host must survive immediate modal close',
    );

    // Reveal a shared host with a nested Popover and verify app-owned aria-hidden={true} survives close.
    cleanup();
    dialogOpen = true;
    let appHidden = false;
    const sharedHost = document.createElement('main');
    document.body.appendChild(sharedHost);

    const renderOwnershipHarness = () =>
      h(
        Providers,
        null,
        h(
          Dialog,
          {
            open: dialogOpen,
            onOpenChange: (next) => {
              dialogOpen = next;
            },
          },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Owner Modal'),
            h(
              Popover,
              { open: true },
              h(PopoverTrigger, null, 'Open nested'),
              h(
                PopoverContent,
                { portalContainer: sharedHost },
                h(Button, null, 'Nested Revealed Action'),
              ),
            ),
          ),
        ),
        createPortal(
          h(Button, { 'aria-hidden': appHidden ? true : undefined }, 'App Hidden Background'),
          sharedHost,
        ),
      );

    const ownerView = render(renderOwnershipHarness());
    assert.equal(screen.queryByRole('button', { name: 'App Hidden Background' }) === null, true);

    appHidden = true;
    ownerView.rerender(renderOwnershipHarness());
    await act(async () => {
      await Promise.resolve();
    });

    dialogOpen = false;
    ownerView.rerender(renderOwnershipHarness());
    assert.equal(
      screen.queryByRole('button', { name: 'App Hidden Background' }) === null,
      true,
      'App-owned aria-hidden={true} applied while modal was open must remain true after modal close',
    );

    // Opening a Dialog rendered inside nonmodal Popover or nonmodal DropdownMenu must not loop.
    cleanup();
    function NonmodalPopoverWithChildDialog(): ReactElement {
      const [showChild, setShowChild] = useState(false);
      return h(
        Providers,
        null,
        h(
          Popover,
          { open: true, modal: false },
          h(PopoverTrigger, null, 'Pop Trigger'),
          h(
            PopoverContent,
            null,
            h(Button, { onClick: () => setShowChild(true) }, 'Open Dialog From Popover'),
            h(
              Dialog,
              { open: showChild, onOpenChange: setShowChild },
              h(
                DialogContent,
                null,
                h(DialogTitle, null, 'Dialog From Popover'),
                h(Button, null, 'Inside Popover Child Dialog'),
              ),
            ),
          ),
        ),
      );
    }
    render(h(NonmodalPopoverWithChildDialog));
    fireEvent.click(screen.getByRole('button', { name: 'Open Dialog From Popover' }));
    assert.ok(screen.getByRole('button', { name: 'Inside Popover Child Dialog' }));

    cleanup();
    function NonmodalMenuWithChildDialog(): ReactElement {
      const [showChild, setShowChild] = useState(false);
      return h(
        Providers,
        null,
        h(
          DropdownMenu,
          { open: true, modal: false },
          h(DropdownMenuTrigger, null, 'Menu Trigger'),
          h(
            DropdownMenuContent,
            null,
            h(
              DropdownMenuItem,
              {
                onSelect: (event) => {
                  event.preventDefault();
                  setShowChild(true);
                },
              },
              'Open Dialog From Menu',
            ),
            h(
              Dialog,
              { open: showChild, onOpenChange: setShowChild },
              h(
                DialogContent,
                null,
                h(DialogTitle, null, 'Dialog From Menu'),
                h(Button, null, 'Inside Menu Child Dialog'),
              ),
            ),
          ),
        ),
      );
    }
    render(h(NonmodalMenuWithChildDialog));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open Dialog From Menu' }));
    assert.ok(screen.getByRole('button', { name: 'Inside Menu Child Dialog' }));

    // Same-commit open child Dialog inside nonmodal Popover and DropdownMenu keeps focus trap.
    cleanup();
    const sameCommitBg = document.createElement('button');
    sameCommitBg.type = 'button';
    sameCommitBg.textContent = 'Same Commit BG';
    document.body.appendChild(sameCommitBg);
    render(
      h(
        Providers,
        null,
        h(
          Popover,
          { open: true, modal: false },
          h(PopoverTrigger, null, 'Trigger'),
          h(
            PopoverContent,
            null,
            h(Button, null, 'Popover Button'),
            h(
              Dialog,
              { open: true },
              h(
                DialogContent,
                null,
                h(DialogTitle, null, 'Same Commit Pop Child'),
                h(Button, null, 'Same Commit Dialog Action'),
              ),
            ),
          ),
        ),
      ),
    );
    assert.ok(
      document.activeElement?.textContent?.includes('Same Commit Dialog Action'),
      'Same-commit child Dialog must receive initial focus over parent Popover',
    );
    sameCommitBg.focus();
    assert.ok(
      document.activeElement?.closest('[data-slot="dialog-content"]') !== null,
      'Same-commit child Dialog FocusScope must trap background focus inside Popover',
    );

    cleanup();
    document.body.appendChild(sameCommitBg);
    render(
      h(
        Providers,
        null,
        h(
          DropdownMenu,
          { open: true, modal: false },
          h(DropdownMenuTrigger, null, 'Menu Trigger'),
          h(
            DropdownMenuContent,
            null,
            h(DropdownMenuItem, null, 'Menu Item'),
            h(
              Dialog,
              { open: true },
              h(
                DialogContent,
                null,
                h(DialogTitle, null, 'Same Commit Menu Child'),
                h(Button, null, 'Same Commit Menu Dialog Action'),
              ),
            ),
          ),
        ),
      ),
    );
    assert.ok(
      document.activeElement?.textContent?.includes('Same Commit Menu Dialog Action'),
      'Same-commit child Dialog must receive initial focus over parent nonmodal DropdownMenu',
    );
    sameCommitBg.focus();
    assert.ok(
      document.activeElement?.closest('[data-slot="dialog-content"]') !== null,
      'Same-commit child Dialog FocusScope must trap background focus inside nonmodal DropdownMenu',
    );

    // Switching parent Popover portalContainer while child Dialog is open preserves Dialog focus trap.
    cleanup();
    const portalHost1 = document.createElement('div');
    const portalHost2 = document.createElement('div');
    const trapTestBg = document.createElement('button');
    trapTestBg.type = 'button';
    trapTestBg.textContent = 'Trap BG After Remount';
    document.body.append(portalHost1, portalHost2, trapTestBg);
    let currentPopHost = portalHost1;
    const renderPortalSwapHarness = () =>
      h(
        Providers,
        null,
        h(
          Popover,
          { open: true, modal: false },
          h(PopoverTrigger, null, 'Swap Trigger'),
          h(
            PopoverContent,
            { portalContainer: currentPopHost },
            h(Button, null, 'Parent Pop Button'),
            h(
              Dialog,
              { open: true },
              h(
                DialogContent,
                null,
                h(DialogTitle, null, 'Nested Dialog'),
                h(Button, null, 'Nested Dialog Action'),
              ),
            ),
          ),
        ),
      );
    const swapView = render(renderPortalSwapHarness());
    currentPopHost = portalHost2;
    swapView.rerender(renderPortalSwapHarness());
    trapTestBg.focus();
    assert.ok(
      document.activeElement?.closest('[data-slot="dialog-content"]') !== null,
      'Child Dialog FocusScope must remain topmost after parent Popover switches portalContainer',
    );

    // Live-region containers keep status exposed while masking appended or role-mutated controls.
    cleanup();
    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(DialogContent, null, h(DialogTitle, null, 'Live Guard'), h(Button, null, 'Ok')),
        ),
      ),
    );
    const liveWrapper = document.createElement('div');
    const liveSpan = document.createElement('span');
    liveSpan.setAttribute('role', 'status');
    liveSpan.textContent = 'Initial status';
    const mutableSpan = document.createElement('span');
    mutableSpan.textContent = 'Converted button';
    liveWrapper.append(liveSpan, mutableSpan);
    document.body.appendChild(liveWrapper);
    await act(async () => {
      await Promise.resolve();
    });
    assert.ok(screen.getByRole('status'));
    const lateMixedBtn = document.createElement('button');
    lateMixedBtn.type = 'button';
    lateMixedBtn.textContent = 'Late Live Sibling Button';
    liveWrapper.appendChild(lateMixedBtn);
    mutableSpan.setAttribute('role', 'button');
    mutableSpan.setAttribute('tabindex', '0');
    await act(async () => {
      await Promise.resolve();
    });
    assert.ok(
      screen.getByRole('status'),
      'Status live region inside wrapper must remain exposed after sibling button append',
    );
    assert.equal(
      screen.queryByRole('button', { name: 'Late Live Sibling Button' }) === null,
      true,
      'Interactive button appended to a body live-region wrapper during modal must be masked',
    );
    assert.equal(
      screen.queryByRole('button', { name: 'Converted button' }) === null,
      true,
      'Descendant converted to role="button" tabindex="0" in live wrapper must be masked',
    );

    const directLive = document.createElement('div');
    directLive.setAttribute('role', 'status');
    directLive.textContent = 'Direct status ';
    document.body.appendChild(directLive);
    await act(async () => {
      await Promise.resolve();
    });
    const innerLiveBtn = document.createElement('button');
    innerLiveBtn.type = 'button';
    innerLiveBtn.textContent = 'Inner Status Button';
    directLive.appendChild(innerLiveBtn);
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(screen.getAllByRole('status').length, 2);
    assert.equal(
      screen.queryByRole('button', { name: 'Inner Status Button' }) === null,
      true,
      'Button appended inside a body-level role="status" container must be masked',
    );

    // Same-tick true->false and immediate removeAttribute before close both leave host visible.
    cleanup();
    const preHost = document.createElement('main');
    const preHostBtn = document.createElement('button');
    preHostBtn.type = 'button';
    preHostBtn.textContent = 'Pre-Dialog App Control';
    preHost.appendChild(preHostBtn);
    document.body.appendChild(preHost);
    let preModalOpen = true;
    const renderPreHostModal = () =>
      h(
        Providers,
        null,
        h(
          Dialog,
          {
            open: preModalOpen,
            onOpenChange: (next) => {
              preModalOpen = next;
            },
          },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Pre Host Modal'),
            h(Button, null, 'ModalOk'),
          ),
        ),
      );
    const preHostView = render(renderPreHostModal());
    preHost.setAttribute('aria-hidden', 'true');
    await act(async () => {
      await Promise.resolve();
    });
    preModalOpen = false;
    preHostView.rerender(renderPreHostModal());
    assert.equal(
      screen.queryByRole('button', { name: 'Pre-Dialog App Control' }) === null,
      true,
      'App-owned aria-hidden="true" written to Radix-masked body host must survive modal close',
    );

    // Clearing previously recorded app-owned aria-hidden right before close exposes the host.
    preModalOpen = true;
    preHostView.rerender(renderPreHostModal());
    preHost.setAttribute('aria-hidden', 'true');
    await act(async () => {
      await Promise.resolve();
    });
    preHost.removeAttribute('aria-hidden');
    preModalOpen = false;
    preHostView.rerender(renderPreHostModal());
    assert.ok(
      screen.getByRole('button', { name: 'Pre-Dialog App Control' }),
      'Clearing app-owned aria-hidden right before modal close must keep host visible',
    );

    // Same-tick true followed by false before close must also leave the host visible.
    preHost.removeAttribute('aria-hidden');
    preModalOpen = true;
    preHostView.rerender(renderPreHostModal());
    preHost.setAttribute('aria-hidden', 'true');
    preHost.setAttribute('aria-hidden', 'false');
    preModalOpen = false;
    preHostView.rerender(renderPreHostModal());
    assert.ok(
      screen.getByRole('button', { name: 'Pre-Dialog App Control' }),
      'Same-tick aria-hidden="true" then "false" must keep host visible after modal close',
    );

    // Same-tick false followed by true before close preserves app-owned aria-hidden="true".
    preHost.removeAttribute('aria-hidden');
    preModalOpen = true;
    preHostView.rerender(renderPreHostModal());
    preHost.setAttribute('aria-hidden', 'false');
    preHost.setAttribute('aria-hidden', 'true');
    preModalOpen = false;
    preHostView.rerender(renderPreHostModal());
    assert.equal(
      screen.queryByRole('button', { name: 'Pre-Dialog App Control' }) === null,
      true,
      'Same-tick aria-hidden="false" then "true" must preserve hidden host after modal close',
    );

    // Parent Popover portalContainer swap preserves sibling/child ResponsiveDialog input draft and focus trap.
    cleanup();
    const { PHONE_QUERY, useMediaQuery } = await import('../src/lib/useMediaQuery');
    const desktopHost = document.createElement('div');
    const phoneHost = document.createElement('div');
    const bgDraftTrap = document.createElement('button');
    bgDraftTrap.type = 'button';
    bgDraftTrap.textContent = 'Outside Draft Trap';
    document.body.append(desktopHost, phoneHost, bgDraftTrap);

    function PortalSwapDraftHarness(): ReactElement {
      const isPhone = useMediaQuery(PHONE_QUERY);
      return h(
        Providers,
        null,
        h(
          Popover,
          { open: true, modal: false },
          h(PopoverTrigger, null, 'Parent trigger'),
          h(
            PopoverContent,
            { portalContainer: isPhone ? phoneHost : desktopHost },
            h(Button, null, 'Parent Pop Action'),
          ),
          h(ResponsiveDialog, {
            open: true,
            onClose: () => {},
            title: 'Child Editor',
            children: h(Input, { 'aria-label': 'Draft', defaultValue: 'Initial' }),
          }),
        ),
      );
    }
    render(h(PortalSwapDraftHarness));
    const draftBefore = screen.getByRole<HTMLInputElement>('textbox', { name: 'Draft' });
    draftBefore.value = 'Unsaved text';
    draftBefore.focus();
    act(() => {
      mediaController.setPhone(true);
    });
    const draftAfter = screen.getByRole<HTMLInputElement>('textbox', { name: 'Draft' });
    assert.ok(
      draftBefore === draftAfter,
      'ResponsiveDialog input must not remount across parent portal swap',
    );
    assert.equal(draftAfter.value, 'Unsaved text');
    bgDraftTrap.focus();
    assert.ok(
      document.activeElement?.closest('[data-slot="responsive-dialog"]') !== null,
      'Focus must remain trapped in ResponsiveDialog after parent Popover swaps portalContainer',
    );

    // Late live region inserted into an already-masked body child becomes discoverable while masking controls,
    // and interactive controls with aria-live or wrapping [role="status"] remain masked.
    cleanup();
    const maskedSection = document.createElement('section');
    const maskedSectionBtn = document.createElement('button');
    maskedSectionBtn.type = 'button';
    maskedSectionBtn.textContent = 'Masked Section Action';
    maskedSection.appendChild(maskedSectionBtn);
    document.body.appendChild(maskedSection);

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
            h(DialogTitle, null, 'Mask Test'),
            h(Button, null, 'Inside Modal'),
          ),
        ),
      ),
    );
    assert.equal(screen.queryByRole('button', { name: 'Masked Section Action' }) === null, true);

    const lateStatus = document.createElement('span');
    lateStatus.setAttribute('role', 'status');
    lateStatus.textContent = 'Section synced';
    maskedSection.appendChild(lateStatus);

    const liveButton = document.createElement('button');
    liveButton.type = 'button';
    liveButton.setAttribute('aria-live', 'polite');
    liveButton.textContent = 'Interactive Live Button';
    document.body.appendChild(liveButton);

    const roleButtonWrappingStatus = document.createElement('div');
    roleButtonWrappingStatus.setAttribute('role', 'button');
    roleButtonWrappingStatus.setAttribute('tabindex', '0');
    const wrappedStatus = document.createElement('span');
    wrappedStatus.setAttribute('role', 'status');
    wrappedStatus.textContent = 'Wrapped status';
    roleButtonWrappingStatus.appendChild(wrappedStatus);
    document.body.appendChild(roleButtonWrappingStatus);

    await act(async () => {
      await Promise.resolve();
    });

    assert.ok(
      screen.getAllByRole('status').some((el) => el.textContent?.includes('Section synced')),
      'First live region appended inside existing masked body child must be exposed',
    );
    assert.equal(screen.queryByRole('button', { name: 'Masked Section Action' }) === null, true);
    assert.equal(
      screen.queryByRole('button', { name: 'Interactive Live Button' }) === null,
      true,
      'Body button with aria-live must stay masked during open modal',
    );
    assert.equal(
      screen.queryByRole('button', { name: /Wrapped status/ }) === null,
      true,
      'Interactive role="button" wrapping a status must stay masked during open modal',
    );

    // Background contenteditable editor with aria-live must stay masked while modal is open.
    const liveTextbox = document.createElement('div');
    liveTextbox.setAttribute('contenteditable', 'true');
    liveTextbox.setAttribute('role', 'textbox');
    liveTextbox.setAttribute('aria-live', 'polite');
    liveTextbox.setAttribute('aria-label', 'Live Caption Editor');
    document.body.appendChild(liveTextbox);

    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      screen.queryByRole('textbox', { name: 'Live Caption Editor' }) === null,
      true,
      'Contenteditable role="textbox" with aria-live must stay masked during open modal',
    );
    liveTextbox.remove();

    // App-owned aria-hidden wrapper stays hidden even if a live region is appended while modal is open.
    cleanup();
    const appHiddenWrapper = document.createElement('aside');
    appHiddenWrapper.setAttribute('aria-hidden', 'true');
    document.body.appendChild(appHiddenWrapper);
    const sharedPortal = document.createElement('div');
    document.body.appendChild(sharedPortal);

    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: sharedPortal },
            h(DialogTitle, null, 'Shared Host Modal'),
            h(Button, null, 'Modal Action'),
          ),
        ),
      ),
    );
    const hiddenStatus = document.createElement('span');
    hiddenStatus.setAttribute('role', 'status');
    hiddenStatus.textContent = 'Should stay hidden';
    appHiddenWrapper.appendChild(hiddenStatus);

    const sharedLiveStatus = document.createElement('span');
    sharedLiveStatus.setAttribute('role', 'status');
    sharedLiveStatus.textContent = 'Shared portal ready';
    sharedPortal.appendChild(sharedLiveStatus);

    await act(async () => {
      await Promise.resolve();
    });

    assert.equal(appHiddenWrapper.getAttribute('aria-hidden'), 'true');
    assert.equal(
      screen.queryByRole('status', { name: /Should stay hidden/ }) === null,
      true,
      'App-owned aria-hidden wrapper must not be revealed by appending a live region',
    );
    assert.ok(
      screen.getAllByRole('status').some((el) => el.textContent?.includes('Shared portal ready')),
      'Late live region inside a shared portal host must remain exposed',
    );
    cleanup();
    appHiddenWrapper.remove();
    sharedPortal.remove();

    // ResponsiveDialog inside PopoverContent survives portalContainer swap, and disabled last focus falls back.
    mediaController.setPhone(false);
    const insideDesktop = document.createElement('div');
    const insidePhone = document.createElement('div');
    const outsideFocusTrap = document.createElement('button');
    outsideFocusTrap.type = 'button';
    outsideFocusTrap.textContent = 'Outside Trap';
    document.body.append(insideDesktop, insidePhone, outsideFocusTrap);

    function NestedInContentHarness(): ReactElement {
      const isPhone = useMediaQuery(PHONE_QUERY);
      return h(
        Providers,
        null,
        h(
          Popover,
          { open: true, modal: false },
          h(PopoverTrigger, null, 'Inside parent'),
          h(
            PopoverContent,
            { portalContainer: isPhone ? insidePhone : insideDesktop },
            h(ResponsiveDialog, {
              open: true,
              onClose: () => {},
              title: 'Dialog Inside Content',
              children: h(
                Fragment,
                null,
                h(Input, { 'aria-label': 'Nested Draft', defaultValue: 'Start' }),
                h(Button, null, 'Fallback Action'),
              ),
            }),
          ),
        ),
      );
    }
    render(h(NestedInContentHarness));
    const nestedDraftBefore = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Nested Draft',
    });
    nestedDraftBefore.value = 'Edited inside popover';
    nestedDraftBefore.focus();
    act(() => {
      mediaController.setPhone(true);
    });
    const nestedDraftAfter = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Nested Draft',
    });
    assert.ok(nestedDraftBefore === nestedDraftAfter);
    assert.equal(nestedDraftAfter.value, 'Edited inside popover');

    nestedDraftAfter.disabled = true;
    outsideFocusTrap.focus();
    assert.ok(
      document.activeElement?.textContent?.includes('Fallback Action') ||
        document.activeElement?.closest('[data-slot="responsive-dialog"]') !== null,
      'Focus trap must fall back to another enabled control when last focused control becomes disabled',
    );
    cleanup();
    insideDesktop.remove();
    insidePhone.remove();
    outsideFocusTrap.remove();

    // Modal DropdownMenu swapping portalContainer preserves child ResponsiveDialog draft & focus after effects flush.
    mediaController.setPhone(false);
    const menuDesktop = document.createElement('div');
    const menuPhone = document.createElement('div');
    const outsideMenuTrap = document.createElement('button');
    outsideMenuTrap.type = 'button';
    outsideMenuTrap.textContent = 'Outside Menu Trap';
    document.body.append(menuDesktop, menuPhone, outsideMenuTrap);

    function ModalMenuSwapHarness(): ReactElement {
      const isPhone = useMediaQuery(PHONE_QUERY);
      return h(
        Providers,
        null,
        h(
          DropdownMenu,
          { open: true },
          h(DropdownMenuTrigger, null, 'Menu trigger'),
          h(
            DropdownMenuContent,
            { portalContainer: isPhone ? menuPhone : menuDesktop },
            h(DropdownMenuItem, null, 'Parent Item'),
          ),
          h(ResponsiveDialog, {
            open: true,
            onClose: () => {},
            title: 'Menu Child Dialog',
            children: h(Input, { 'aria-label': 'Menu Child Draft', defaultValue: 'Init' }),
          }),
        ),
      );
    }
    render(h(ModalMenuSwapHarness));
    const menuDraftBefore = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Menu Child Draft',
    });
    menuDraftBefore.value = 'Kept across menu swap';
    menuDraftBefore.focus();
    await act(async () => {
      mediaController.setPhone(true);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const menuDraftAfter = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Menu Child Draft',
    });
    assert.ok(menuDraftBefore === menuDraftAfter);
    assert.equal(menuDraftAfter.value, 'Kept across menu swap');
    assert.ok(
      document.activeElement?.closest('[data-slot="responsive-dialog"]') !== null,
      'Modal parent menu swap must not steal settled focus from child dialog',
    );
    outsideMenuTrap.focus();
    assert.ok(
      document.activeElement?.closest('[data-slot="responsive-dialog"]') !== null,
      'Focus leaving to background must return to child dialog rather than parent menu',
    );
    cleanup();
    menuDesktop.remove();
    menuPhone.remove();
    outsideMenuTrap.remove();

    // Same-tick removeAttribute + setAttribute('aria-hidden', 'true') before dialog close preserves 'true'.
    const rehiddenSection = document.createElement('section');
    rehiddenSection.textContent = 'Background Section';
    document.body.appendChild(rehiddenSection);

    function SameTickRehideHarness({ open }: { open: boolean }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open },
          h(DialogContent, null, h(DialogTitle, null, 'Same Tick Test'), h(Button, null, 'Close')),
        ),
      );
    }
    const rehideView = render(h(SameTickRehideHarness, { open: true }));
    await act(async () => {
      rehiddenSection.removeAttribute('aria-hidden');
      rehiddenSection.setAttribute('aria-hidden', 'true');
      rehideView.rerender(h(SameTickRehideHarness, { open: false }));
      await Promise.resolve();
    });
    assert.equal(
      rehiddenSection.getAttribute('aria-hidden'),
      'true',
      'App removeAttribute + setAttribute("aria-hidden", "true") in same tick must persist after close',
    );
    cleanup();
    rehiddenSection.remove();

    // Reverse open order ([A, B] closed -> open B then A) places A's portal host after B in DOM order,
    // and swapping A's portalContainer while independent B is open keeps B foregrounded and exposed.
    const hostA1 = document.createElement('div');
    const hostA2 = document.createElement('div');
    document.body.append(hostA1, hostA2);

    function MultiDialogStackHarness({
      openA,
      openB,
      portalA,
    }: {
      openA: boolean;
      openB: boolean;
      portalA?: HTMLElement;
    }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open: openA },
          h(
            DialogContent,
            { portalContainer: portalA },
            h(DialogTitle, null, 'Dialog Alpha'),
            h(Button, null, 'Alpha Action'),
          ),
        ),
        h(
          Dialog,
          { open: openB },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Dialog Beta'),
            h(Button, null, 'Beta Action'),
          ),
        ),
      );
    }
    const multiView = render(h(MultiDialogStackHarness, { openA: false, openB: false }));
    multiView.rerender(h(MultiDialogStackHarness, { openA: false, openB: true }));
    multiView.rerender(h(MultiDialogStackHarness, { openA: true, openB: true }));

    const allDialogs = Array.from(document.querySelectorAll('[data-slot="dialog-content"]'));
    const alphaNode = allDialogs.find((el) => el.textContent?.includes('Dialog Alpha'))!;
    const betaNode = allDialogs.find((el) => el.textContent?.includes('Dialog Beta'))!;
    assert.ok(alphaNode && betaNode);
    assert.ok(
      Boolean(betaNode.compareDocumentPosition(alphaNode) & Node.DOCUMENT_POSITION_FOLLOWING),
      'Opening A after B must append A portal host after B for top visual paint order',
    );
    cleanup();

    const fgView = render(
      h(MultiDialogStackHarness, { openA: true, openB: false, portalA: hostA1 }),
    );
    fgView.rerender(h(MultiDialogStackHarness, { openA: true, openB: true, portalA: hostA1 }));
    const lateHostA2 = document.createElement('div');
    lateHostA2.style.position = 'relative';
    lateHostA2.style.zIndex = '60';
    document.body.appendChild(lateHostA2);
    fgView.rerender(h(MultiDialogStackHarness, { openA: true, openB: true, portalA: lateHostA2 }));
    assert.ok(screen.getByRole('button', { name: 'Beta Action' }));
    assert.equal(screen.queryByRole('button', { name: 'Alpha Action' }) === null, true);

    const stackedDialogs = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    );
    const stackedAlphaHost = stackedDialogs
      .find((el) => el.textContent?.includes('Dialog Alpha'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const stackedBetaHost = stackedDialogs
      .find((el) => el.textContent?.includes('Dialog Beta'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(stackedAlphaHost && stackedBetaHost);
    assert.ok(
      Number(stackedBetaHost.style.zIndex || '50') > 60 &&
        Number(stackedBetaHost.style.zIndex || '50') >
          Number(stackedAlphaHost.style.zIndex || '50'),
      'Foreground Dialog B must outrank background Dialog A even inside a z-index: 60 late host',
    );
    lateHostA2.style.zIndex = '100';
    await act(async () => {
      await Promise.resolve();
    });
    assert.ok(
      Number(stackedBetaHost.style.zIndex || '50') > 100,
      'Raising background Dialog A custom host dynamically to 100 must keep foreground B on top',
    );
    cleanup();
    hostA1.remove();
    hostA2.remove();
    lateHostA2.remove();

    // When foreground B sits inside a lower stacking context (z-index: 40) than A (z-index: 60),
    // background A portal host is hidden while occluded by B and revealed again on B close.
    const trappedFgHost = document.createElement('div');
    trappedFgHost.style.position = 'relative';
    trappedFgHost.style.zIndex = '40';
    const highBgHost = document.createElement('div');
    highBgHost.style.position = 'relative';
    highBgHost.style.zIndex = '60';
    document.body.append(trappedFgHost, highBgHost);

    function TrappedStackHarness({ showB }: { showB: boolean }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: highBgHost },
            h(DialogTitle, null, 'Trapped A'),
            h(Button, null, 'Alpha'),
          ),
        ),
        showB
          ? h(
              Dialog,
              { open: true },
              h(
                DialogContent,
                { portalContainer: trappedFgHost },
                h(DialogTitle, null, 'Trapped B'),
                h(Button, null, 'Beta'),
              ),
            )
          : null,
      );
    }
    const trappedView = render(h(TrappedStackHarness, { showB: true }));
    const trappedAlphaHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Trapped A'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.equal(trappedAlphaHost?.style.visibility, 'hidden');
    trappedView.rerender(h(TrappedStackHarness, { showB: false }));
    assert.equal(trappedAlphaHost?.style.visibility, '');
    cleanup();
    trappedFgHost.remove();
    highBgHost.remove();

    // Closing modal inside nonmodal Popover cleans/monitors app-owned aria-hidden while Popover stays open.
    const appHiddenOutside = document.createElement('section');
    appHiddenOutside.setAttribute('aria-hidden', 'true');
    appHiddenOutside.textContent = 'App controlled section';
    document.body.appendChild(appHiddenOutside);

    function PopoverModalCleanupHarness({
      popOpen,
      dlgOpen,
    }: {
      popOpen: boolean;
      dlgOpen: boolean;
    }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Popover,
          { open: popOpen, modal: false },
          h(PopoverTrigger, null, 'Pop'),
          h(PopoverContent, null, h(Button, null, 'PopBtn')),
          h(
            Dialog,
            { open: dlgOpen },
            h(DialogContent, null, h(DialogTitle, null, 'Inner Modal'), h(Button, null, 'Ok')),
          ),
        ),
      );
    }
    const z50Style = document.createElement('style');
    z50Style.textContent = '.z-50 { z-index: 50; }';
    document.head.appendChild(z50Style);
    const popCleanupView = render(h(PopoverModalCleanupHarness, { popOpen: true, dlgOpen: true }));
    const popWrapperBefore = document
      .querySelector('[data-slot="popover-content"]')
      ?.closest<HTMLElement>('[data-radix-popper-content-wrapper]');
    assert.ok(popWrapperBefore);
    popCleanupView.rerender(h(PopoverModalCleanupHarness, { popOpen: true, dlgOpen: false }));
    const popWrapperAfter = document
      .querySelector('[data-slot="popover-content"]')
      ?.closest<HTMLElement>('[data-radix-popper-content-wrapper]');
    assert.equal(
      popWrapperAfter?.style.zIndex,
      '50',
      'Surviving Popover wrapper must retain its z-index: 50 after nested dialog closes',
    );
    appHiddenOutside.removeAttribute('aria-hidden');
    await act(async () => {
      await Promise.resolve();
    });
    popCleanupView.rerender(h(PopoverModalCleanupHarness, { popOpen: false, dlgOpen: false }));
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      appHiddenOutside.getAttribute('aria-hidden'),
      null,
      'Clearing app aria-hidden while Popover stays open must not be reverted on Popover close',
    );
    cleanup();
    appHiddenOutside.remove();
    z50Style.remove();

    // Removing the last live region re-masks its background section, and multi-token role widgets stay masked.
    const namedRegion = document.createElement('section');
    namedRegion.setAttribute('aria-label', 'Background Updates');
    const fallbackWidget = document.createElement('div');
    fallbackWidget.setAttribute('role', 'checkbox button');
    fallbackWidget.setAttribute('aria-checked', 'false');
    fallbackWidget.setAttribute('aria-live', 'polite');
    fallbackWidget.textContent = 'Live Fallback Checkbox';
    document.body.append(namedRegion, fallbackWidget);

    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(DialogContent, null, h(DialogTitle, null, 'Region Test'), h(Button, null, 'Stay')),
        ),
      ),
    );
    assert.equal(screen.queryByRole('region', { name: 'Background Updates' }) === null, true);
    assert.equal(
      screen.queryByRole('checkbox', { name: 'Live Fallback Checkbox' }) === null,
      true,
      'Element with token-list role="checkbox button" and aria-live must stay masked',
    );

    const tempStatus = document.createElement('span');
    tempStatus.setAttribute('role', 'status');
    tempStatus.textContent = 'Temporary live update';
    namedRegion.appendChild(tempStatus);
    await act(async () => {
      await Promise.resolve();
    });
    assert.ok(screen.getByRole('region', { name: 'Background Updates' }));

    tempStatus.remove();
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      screen.queryByRole('region', { name: 'Background Updates' }) === null,
      true,
      'Removing the last live region must re-mask its background container',
    );
    cleanup();
    namedRegion.remove();
    fallbackWidget.remove();

    // Clearing app aria-hidden inside dialog onOpenAutoFocus must persist after close.
    const focusClearSection = document.createElement('section');
    focusClearSection.setAttribute('aria-hidden', 'true');
    focusClearSection.textContent = 'Focus-cleared background';
    document.body.appendChild(focusClearSection);

    function OnOpenFocusClearHarness({ open }: { open: boolean }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open },
          h(
            DialogContent,
            {
              onOpenAutoFocus: () => {
                focusClearSection.removeAttribute('aria-hidden');
              },
            },
            h(DialogTitle, null, 'Clear On Focus'),
            h(Button, null, 'Done'),
          ),
        ),
      );
    }
    const focusClearView = render(h(OnOpenFocusClearHarness, { open: true }));
    focusClearView.rerender(h(OnOpenFocusClearHarness, { open: false }));
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      focusClearSection.getAttribute('aria-hidden'),
      null,
      'Clearing aria-hidden inside onOpenAutoFocus must remain cleared after dialog close',
    );
    cleanup();
    focusClearSection.remove();

    // First recognized WAI-ARIA role token determines role="status button" vs role="region status".
    const statusFirstFallback = document.createElement('div');
    statusFirstFallback.setAttribute('role', 'status button');
    statusFirstFallback.textContent = 'Status first fallback';
    const regionFirstFallback = document.createElement('div');
    regionFirstFallback.setAttribute('role', 'region status');
    regionFirstFallback.setAttribute('aria-label', 'Region First Fallback');
    regionFirstFallback.textContent = 'Should stay hidden behind modal';
    document.body.append(statusFirstFallback, regionFirstFallback);

    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(DialogContent, null, h(DialogTitle, null, 'Role Precedence'), h(Button, null, 'Ok')),
        ),
      ),
    );
    assert.ok(
      screen.getAllByRole('status').some((el) => el.textContent?.includes('Status first fallback')),
      'role="status button" resolves to status and stays exposed as live region',
    );
    assert.equal(
      regionFirstFallback.getAttribute('aria-hidden'),
      'true',
      'role="region status" resolves to region (first token) and must stay hidden behind modal',
    );
    cleanup();
    statusFirstFallback.remove();
    regionFirstFallback.remove();

    // Background tooltip inside Dialog A stays below foreground Dialog B,
    // tooltip Popper wrapper retains base z-index: 50 after B closes,
    // and caller dynamic inline zIndex (80 -> 123) on DialogContent survives stacking.
    const stackCss = document.createElement('style');
    stackCss.textContent = '.z-50 { z-index: 50; }';
    document.head.appendChild(stackCss);
    function StackedTooltipHarness({
      showSecond,
      baseZ,
    }: {
      showSecond: boolean;
      baseZ: number;
    }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { style: { zIndex: baseZ } },
            h(DialogTitle, null, 'Styled Base Modal'),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'BaseTipTrigger')),
              h(TooltipContent, null, 'Background tip'),
            ),
          ),
        ),
        showSecond
          ? h(
              Dialog,
              { open: true },
              h(
                DialogContent,
                null,
                h(DialogTitle, null, 'Foreground Modal'),
                h(
                  Tooltip,
                  { open: true },
                  h(TooltipTrigger, { asChild: true }, h(Button, null, 'TipTrigger')),
                  h(TooltipContent, null, 'Foreground tip'),
                ),
              ),
            )
          : null,
      );
    }
    const tipStackView = render(h(StackedTooltipHarness, { showSecond: true, baseZ: 80 }));
    const tipHosts = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    );
    const bgTipHost = tipHosts
      .find((el) => el.textContent?.includes('Background tip'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const fgTipHost = tipHosts
      .find((el) => el.textContent?.includes('Foreground tip'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const fgModalHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Foreground Modal'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(bgTipHost && fgTipHost && fgModalHost);
    assert.ok(
      Number(fgTipHost.style.zIndex || '0') > Number(fgModalHost.style.zIndex || '50'),
      'Tooltip inside foreground Dialog B must paint above Dialog B scrim/content',
    );
    assert.ok(
      Number(bgTipHost.style.zIndex || '50') < Number(fgModalHost.style.zIndex || '50'),
      'Tooltip inside covered Dialog A must stay below foreground Dialog B',
    );
    tipStackView.rerender(h(StackedTooltipHarness, { showSecond: true, baseZ: 123 }));
    tipStackView.rerender(h(StackedTooltipHarness, { showSecond: false, baseZ: 123 }));
    const restoredStyledModal = document.querySelector<HTMLElement>(
      '[data-slot="dialog-content"]',
    )!;
    assert.equal(
      restoredStyledModal.style.zIndex,
      '123',
      'Updated caller inline zIndex (80 -> 123) on DialogContent must be preserved after stacked dialog closes',
    );
    const remainingTipWrapper = document
      .querySelector('[data-slot="tooltip-content"]')
      ?.closest<HTMLElement>('[data-radix-popper-content-wrapper]');
    assert.equal(
      remainingTipWrapper?.style.zIndex,
      '50',
      'Surviving tooltip Popper wrapper must return to base z-index: 50 after stacked dialog closes',
    );
    cleanup();
    stackCss.remove();

    // Canceled dialog root that never renders content must release any app-owned aria-hidden snapshot.
    function DelayedDialogHarness({
      open,
      mountContent,
    }: {
      open: boolean;
      mountContent: boolean;
    }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open },
          mountContent
            ? h(DialogContent, null, h(DialogTitle, null, 'Delayed Content'), h(Button, null, 'Ok'))
            : null,
        ),
      );
    }

    const canceledSection = document.createElement('section');
    canceledSection.setAttribute('aria-hidden', 'true');
    canceledSection.textContent = 'Canceled snapshot check';
    document.body.appendChild(canceledSection);

    const canceledView = render(h(DelayedDialogHarness, { open: true, mountContent: false }));
    canceledView.rerender(h(DelayedDialogHarness, { open: false, mountContent: false }));
    canceledSection.removeAttribute('aria-hidden');
    canceledView.rerender(h(DelayedDialogHarness, { open: true, mountContent: true }));
    canceledView.rerender(h(DelayedDialogHarness, { open: false, mountContent: false }));
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      canceledSection.getAttribute('aria-hidden'),
      null,
      'Canceled Dialog root must not leave stale aria-hidden snapshot for subsequent dialogs',
    );
    cleanup();
    canceledSection.remove();

    // Delayed DialogContent mounting after observer flush must not restore stale cleared aria-hidden.
    const delayedSection = document.createElement('section');
    delayedSection.setAttribute('aria-hidden', 'true');
    delayedSection.textContent = 'Delayed clear section';
    document.body.appendChild(delayedSection);

    const delayedView = render(h(DelayedDialogHarness, { open: true, mountContent: false }));
    delayedSection.removeAttribute('aria-hidden');
    await act(async () => {
      await Promise.resolve();
    });
    delayedView.rerender(h(DelayedDialogHarness, { open: true, mountContent: true }));
    delayedView.rerender(h(DelayedDialogHarness, { open: false, mountContent: false }));
    await act(async () => {
      await Promise.resolve();
    });
    assert.equal(
      delayedSection.getAttribute('aria-hidden'),
      null,
      'Clearing aria-hidden before delayed DialogContent mounts must persist after Dialog closes',
    );
    cleanup();
    delayedSection.remove();

    // Toaster keeps (F8) active when an open Dialog root has not mounted content yet,
    // suppresses (F8) once DialogContent mounts, and restores it when closed.
    function ModalToastF8Harness({
      modalOpen,
      mountContent = true,
    }: {
      modalOpen: boolean;
      mountContent?: boolean;
    }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open: modalOpen },
          mountContent
            ? h(DialogContent, null, h(DialogTitle, null, 'Modal Guard'), h(Button, null, 'Close'))
            : null,
        ),
        h(Toaster),
      );
    }
    const f8View = render(h(ModalToastF8Harness, { modalOpen: true, mountContent: false }));
    act(() => {
      toast.success('Background notice');
    });
    const toastRegionDuringModal = document
      .querySelector('[data-slot="toast-viewport"]')
      ?.closest('[role="region"]');
    assert.ok(toastRegionDuringModal);
    assert.match(
      toastRegionDuringModal.getAttribute('aria-label') ?? '',
      /F8/,
      'Toast region must keep F8 shortcut active while Dialog root has no mounted content',
    );
    f8View.rerender(h(ModalToastF8Harness, { modalOpen: true, mountContent: true }));
    assert.equal(
      (toastRegionDuringModal.getAttribute('aria-label') ?? '').includes('F8'),
      false,
      'Toast region must not advertise F8 while modal DialogContent blocks shortcut',
    );
    f8View.rerender(h(ModalToastF8Harness, { modalOpen: false, mountContent: false }));
    assert.match(
      toastRegionDuringModal.getAttribute('aria-label') ?? '',
      /F8/,
      'Toast region restores F8 shortcut label once modal closes',
    );
    toast.dismiss();
    cleanup();

    // Dialog B portaled inside Dialog A stays visible and exposed even with Tooltip B in z-20 container.
    const nestedTipHost20 = document.createElement('div');
    nestedTipHost20.style.position = 'relative';
    nestedTipHost20.style.zIndex = '20';
    document.body.appendChild(nestedTipHost20);

    function PortalInsideParentHarness(): ReactElement {
      const [insideHost, setInsideHost] = useState<HTMLDivElement | null>(null);
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Parent Container Modal'),
            h('div', { ref: setInsideHost }),
          ),
        ),
        insideHost
          ? h(
              Dialog,
              { open: true },
              h(
                DialogContent,
                { portalContainer: insideHost },
                h(DialogTitle, null, 'Child In Parent Portal'),
                h(
                  Tooltip,
                  { open: true },
                  h(TooltipTrigger, { asChild: true }, h(Button, null, 'Reachable Child Button')),
                  h(TooltipContent, { portalContainer: nestedTipHost20 }, 'Child Tooltip In 20'),
                ),
              ),
            )
          : null,
      );
    }
    render(h(PortalInsideParentHarness));
    const parentHostEl = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Parent Container Modal'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const childBtn = screen.getByRole('button', { name: 'Reachable Child Button' });
    const childHostEl = childBtn.closest<HTMLElement>('[data-uis-portal-host]');
    const nestedTipHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Child Tooltip In 20'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(parentHostEl && childHostEl && nestedTipHost);
    assert.notEqual(parentHostEl.style.visibility, 'hidden');
    assert.notEqual(childHostEl.style.visibility, 'hidden');
    assert.ok(
      Number(parentHostEl.style.zIndex || '50') >= 50 &&
        Number(childHostEl.style.zIndex || '50') > 50 &&
        nestedTipHost20.contains(nestedTipHost),
      'Parent Dialog A stays visible >= 50 above BottomTabs while child Dialog B outranks A inside A and caller portalContainer is preserved',
    );
    cleanup();
    nestedTipHost20.remove();

    // Separate positioned z-index 60 and 40 containers under a shared app root still hide A behind B.
    const sharedRoot = document.createElement('div');
    const sharedSubA = document.createElement('div');
    sharedSubA.style.position = 'relative';
    sharedSubA.style.zIndex = '60';
    const sharedSubB = document.createElement('div');
    sharedSubB.style.position = 'relative';
    sharedSubB.style.zIndex = '40';
    sharedRoot.append(sharedSubA, sharedSubB);
    document.body.appendChild(sharedRoot);

    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: sharedSubA },
            h(DialogTitle, null, 'Shared Sub A'),
            h(Button, null, 'Sub A'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: sharedSubB },
            h(DialogTitle, null, 'Shared Sub B'),
            h(Button, null, 'Sub B'),
          ),
        ),
      ),
    );
    const subAHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Shared Sub A'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.equal(
      subAHost?.style.visibility,
      'hidden',
      'Background Dialog A in a z-60 branch under a shared root must hide behind B in a z-40 branch',
    );
    cleanup();
    sharedRoot.remove();

    // Single modal Dialog outranks a page-level tooltip in the default portal,
    // and covered Dialog A custom-hosted tooltip (z-100) is occluded/outranked behind Dialog B + Tooltip B (z-20).
    function SingleModalPageTooltipHarness(): ReactElement {
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(DialogContent, null, h(DialogTitle, null, 'Sole Modal'), h(Button, null, 'Ok')),
        ),
        h(
          Tooltip,
          { open: true },
          h(TooltipTrigger, { asChild: true }, h(Button, null, 'PageTipTrigger')),
          h(TooltipContent, null, 'Page background tooltip'),
        ),
      );
    }
    render(h(SingleModalPageTooltipHarness));
    const soleModalHost = document
      .querySelector('[data-slot="dialog-content"]')
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const pageTipHost = document
      .querySelector('[data-slot="tooltip-content"]')
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(soleModalHost && pageTipHost);
    assert.ok(
      Number(soleModalHost.style.zIndex || '50') > Number(pageTipHost.style.zIndex || '50'),
      'Single open modal must stack above an unexposed page-level tooltip',
    );
    cleanup();

    const tipHost100 = document.createElement('div');
    tipHost100.style.position = 'relative';
    tipHost100.style.zIndex = '100';
    const tipHost20 = document.createElement('div');
    tipHost20.style.position = 'relative';
    tipHost20.style.zIndex = '20';
    document.body.append(tipHost100, tipHost20);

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
            h(DialogTitle, null, 'Covered Dialog A'),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'TipA')),
              h(TooltipContent, { portalContainer: tipHost100 }, 'High custom tooltip A'),
            ),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Active Dialog B'),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'TipB')),
              h(TooltipContent, null, 'Default tooltip B above 101'),
            ),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'TipBCustom')),
              h(TooltipContent, { portalContainer: tipHost20 }, 'Low custom tooltip B'),
            ),
          ),
        ),
      ),
    );
    const highTipAHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('High custom tooltip A'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const activeDialogBHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Active Dialog B'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const coveredDialogAHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Covered Dialog A'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const defaultTipBHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Default tooltip B above 101'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const lowTipBHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Low custom tooltip B'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(
      highTipAHost &&
        activeDialogBHost &&
        coveredDialogAHost &&
        defaultTipBHost &&
        lowTipBHost &&
        highTipAHost.style.visibility === 'hidden' &&
        coveredDialogAHost.style.visibility === 'hidden' &&
        Number(activeDialogBHost.style.zIndex || '50') >= 50 &&
        Number(defaultTipBHost.style.zIndex || '0') >
          Number(activeDialogBHost.style.zIndex || '50') &&
        tipHost20.contains(lowTipBHost),
      'Covered Dialog A and its z-100 tooltip must hide when foreground tooltip sits in z-20, active Dialog B stays >= 50, default Tooltip B sits above B, and explicit portalContainer stays intact',
    );
    cleanup();

    // When active Dialog B itself is trapped inside outer z-40 while background Tooltip A sits in z-100,
    // high background Tooltip A must be occluded (visibility: hidden).
    const trappedOuter40 = document.createElement('div');
    trappedOuter40.style.position = 'relative';
    trappedOuter40.style.zIndex = '40';
    document.body.appendChild(trappedOuter40);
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
            h(DialogTitle, null, 'Covered Dialog A2'),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'TipA2')),
              h(TooltipContent, { portalContainer: tipHost100 }, 'Trapped High Tooltip A2'),
            ),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: trappedOuter40 },
            h(DialogTitle, null, 'Outer 40 Modal B2'),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'TipB2')),
              h(TooltipContent, null, 'Foreground Default Tip B2'),
            ),
          ),
        ),
      ),
    );
    const highTipA2Host = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Trapped High Tooltip A2'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const tipB2Host = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Foreground Default Tip B2'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.equal(
      highTipA2Host?.style.visibility,
      'hidden',
      'Covered Dialog A z-100 tooltip must hide when active Dialog B is trapped at z-40',
    );
    assert.ok(
      tipB2Host &&
        tipB2Host.parentElement === document.body &&
        Number(tipB2Host.style.zIndex || '0') > 40,
      'Default Tooltip B layers above outer-40 Dialog B',
    );
    cleanup();
    trappedOuter40.remove();
    tipHost100.remove();
    tipHost20.remove();

    // Active body Dialog B stays >= 50 (above z-30 chrome and later z-19 covered modal) and default Tooltip B stacks above B.
    const laterHost19 = document.createElement('div');
    laterHost19.style.position = 'relative';
    laterHost19.style.zIndex = '19';
    document.body.append(laterHost19);

    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: laterHost19 },
            h(DialogTitle, null, 'Later z19 Modal A'),
            h(Button, null, 'A19'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Body Modal B Over 19'),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'ZeroTipBtn')),
              h(TooltipContent, null, 'Tooltip Over Modal B'),
            ),
          ),
        ),
      ),
    );
    const bodyOver19Host = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Body Modal B Over 19'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const tipOverBHostEl = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Tooltip Over Modal B'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(
      bodyOver19Host &&
        tipOverBHostEl &&
        Number(bodyOver19Host.style.zIndex || '50') >= 50 &&
        Number(tipOverBHostEl.style.zIndex || '0') > Number(bodyOver19Host.style.zIndex || '50'),
      'Body Modal B stays >= 50 above z-30 chrome and z-19 covered modal while Tooltip B sits above Modal B',
    );
    cleanup();
    laterHost19.remove();

    // Dark Lightbox island portalContainer preserves strict containment inside .theme-dark (never document.body under .theme-light),
    // even when a higher-stacked Popover is open concurrently.
    const outerModal40 = document.createElement('div');
    outerModal40.style.position = 'relative';
    outerModal40.style.zIndex = '50';
    const separateTip20 = document.createElement('div');
    separateTip20.className = 'theme-dark';
    separateTip20.style.position = 'relative';
    separateTip20.style.zIndex = '20';
    document.documentElement.classList.add('theme-light');
    document.body.append(outerModal40, separateTip20);

    function LightboxIslandContainmentHarness({ showCover }: { showCover: boolean }): ReactElement {
      return h(
        Providers,
        null,
        showCover
          ? h(
              Popover,
              { open: true },
              h(PopoverTrigger, { asChild: true }, h(Button, null, 'CoverPopoverTrigger')),
              h(PopoverContent, { portalContainer: outerModal40 }, 'Outer 50 Cover Popover'),
            )
          : null,
        h(
          Tooltip,
          { open: true },
          h(TooltipTrigger, { asChild: true }, h(Button, null, 'PersistentTipBtn')),
          h(TooltipContent, { portalContainer: separateTip20 }, 'Persistent Dark Tip'),
        ),
      );
    }
    const outer40View = render(h(LightboxIslandContainmentHarness, { showCover: true }));
    const persistentTipEl = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    ).find((el) => el.textContent?.includes('Persistent Dark Tip'));
    const outer40TipHost = persistentTipEl?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(
      persistentTipEl &&
        outer40TipHost &&
        separateTip20.contains(outer40TipHost) &&
        outer40TipHost.parentElement === separateTip20 &&
        persistentTipEl.closest('.theme-dark') === separateTip20,
      'Dark-island tooltip must stay strictly mounted inside caller .theme-dark portalContainer under .theme-light page',
    );
    outer40View.rerender(h(LightboxIslandContainmentHarness, { showCover: false }));
    assert.ok(
      separateTip20.contains(persistentTipEl) && outer40TipHost.parentElement === separateTip20,
      'Tooltip host stays identically inside caller portalContainer after Popover closes',
    );
    cleanup();
    document.documentElement.classList.remove('theme-light');
    outerModal40.remove();
    separateTip20.remove();

    // Final desiredBaseExposedZ (Dialog A z-110 -> Dialog B 111) still places default Tooltip B > 111.
    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { style: { zIndex: 110 } },
            h(DialogTitle, null, 'High Z 110 Covered A'),
            h(Button, null, 'A110'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            null,
            h(DialogTitle, null, 'Raised Dialog B Over 110'),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'Tip60Btn')),
              h(TooltipContent, null, 'Tooltip Raised Above 111'),
            ),
          ),
        ),
      ),
    );
    const raisedBHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Raised Dialog B Over 110'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const raisedTipHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Tooltip Raised Above 111'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(
      raisedBHost &&
        raisedTipHost &&
        Number(raisedBHost.style.zIndex || '50') > 110 &&
        Number(raisedTipHost.style.zIndex || '0') > Number(raisedBHost.style.zIndex || '50'),
      'Default Tooltip B must sit > 111 above Dialog B when Dialog B rises over z-110 Dialog A',
    );
    cleanup();

    // Inline CSS variable z-index (`z-index: var(--level)`) resolves computed z-index BEFORE raw inline text.
    const varHost = document.createElement('div');
    varHost.style.position = 'relative';
    varHost.style.setProperty('--level', '20');
    varHost.style.zIndex = 'var(--level)';
    document.body.appendChild(varHost);
    const origGetComputedStyle = window.getComputedStyle.bind(window);
    const origGlobalGetComputedStyle = globalThis.getComputedStyle;
    const patchedGetComputedStyle = (elt: Element, pseudoElt?: string | null) => {
      const res = origGetComputedStyle(elt, pseudoElt);
      if (elt === varHost) {
        res.zIndex = '20';
      }
      return res;
    };
    globalThis.getComputedStyle = patchedGetComputedStyle as typeof getComputedStyle;
    window.getComputedStyle = patchedGetComputedStyle as typeof getComputedStyle;
    try {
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
              h(DialogTitle, null, 'Body Before VarZ'),
              h(Button, null, 'Avar'),
            ),
          ),
          h(
            Dialog,
            { open: true },
            h(
              DialogContent,
              { portalContainer: varHost },
              h(DialogTitle, null, 'VarZ Modal B'),
              h(Button, null, 'Bvar'),
            ),
          ),
        ),
      );
      const bodyBeforeVarZHost = Array.from(
        document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
      )
        .find((el) => el.textContent?.includes('Body Before VarZ'))
        ?.closest<HTMLElement>('[data-uis-portal-host]');
      assert.equal(
        bodyBeforeVarZHost?.style.visibility,
        'hidden',
        'Resolved computed z-index from CSS var(--level) on B wrapper must hide body-portaled A',
      );
      cleanup();
    } finally {
      window.getComputedStyle = origGetComputedStyle;
      globalThis.getComputedStyle = origGlobalGetComputedStyle;
      varHost.remove();
    }

    // Covered Dialog A (z-60) containing foreground Tooltip B still allows active Dialog B (body) to rise > 60
    // and promotes Tooltip B above Dialog B.
    const hostA60ForTip = document.createElement('div');
    hostA60ForTip.style.position = 'relative';
    hostA60ForTip.style.zIndex = '60';
    document.body.appendChild(hostA60ForTip);
    function CoveredAWithFgTipHarness(): ReactElement {
      const [insideA, setInsideA] = useState<HTMLDivElement | null>(null);
      return h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: hostA60ForTip },
            h(DialogTitle, null, 'Covered A60 With Inner Target'),
            h('div', { ref: setInsideA }),
          ),
        ),
        insideA
          ? h(
              Dialog,
              { open: true },
              h(
                DialogContent,
                null,
                h(DialogTitle, null, 'Foreground B Over A60'),
                h(
                  Tooltip,
                  { open: true },
                  h(TooltipTrigger, { asChild: true }, h(Button, null, 'FgTipInA')),
                  h(TooltipContent, { portalContainer: insideA }, 'Fg Tip Targeting Covered A'),
                ),
              ),
            )
          : null,
      );
    }
    render(h(CoveredAWithFgTipHarness));
    const fgOverA60Host = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Foreground B Over A60'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    const fgTipInAHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Fg Tip Targeting Covered A'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(
      fgOverA60Host &&
        fgTipInAHost &&
        Number(fgOverA60Host.style.zIndex || '50') > 60 &&
        hostA60ForTip.contains(fgTipInAHost),
      'Foreground Dialog B must outrank covered Dialog A z-60 even when Tooltip B targets an element inside A',
    );
    cleanup();
    hostA60ForTip.remove();

    // Nested outer-20 -> inner-110 Dialog B with Tooltip B targeting outer-20 must raise tipHost > 110.
    const nestedOuter20 = document.createElement('div');
    nestedOuter20.style.position = 'relative';
    nestedOuter20.style.zIndex = '20';
    const nestedInner110 = document.createElement('div');
    nestedInner110.style.position = 'relative';
    nestedInner110.style.zIndex = '110';
    nestedOuter20.appendChild(nestedInner110);
    document.body.appendChild(nestedOuter20);
    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: nestedInner110 },
            h(DialogTitle, null, 'Inner 110 Modal'),
            h(
              Tooltip,
              { open: true },
              h(TooltipTrigger, { asChild: true }, h(Button, null, 'Inner110TipBtn')),
              h(TooltipContent, { portalContainer: nestedOuter20 }, 'Outer 20 Above Inner 110 Tip'),
            ),
          ),
        ),
      ),
    );
    const outer20TipHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Outer 20 Above Inner 110 Tip'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(
      outer20TipHost && Number(outer20TipHost.style.zIndex || '0') > 110,
      'Tooltip in outer-20 wrapper must sit above inner-110 stacking context hosting Dialog B',
    );
    cleanup();
    nestedOuter20.remove();

    // Changing portalContainer on an open tooltip dynamically recomputes stacking order
    // (moving from body -> outer-20 wrapping an open Popover in inner-110 updates z-index 51 -> 111).
    const swapOuter20 = document.createElement('div');
    swapOuter20.style.position = 'relative';
    swapOuter20.style.zIndex = '20';
    const swapInner110 = document.createElement('div');
    swapInner110.style.position = 'relative';
    swapInner110.style.zIndex = '110';
    swapOuter20.appendChild(swapInner110);
    document.body.appendChild(swapOuter20);
    function DynamicTooltipPortalHarness({ target }: { target: HTMLElement | null }): ReactElement {
      return h(
        Providers,
        null,
        h(
          Popover,
          { open: true },
          h(PopoverTrigger, { asChild: true }, h(Button, null, 'Inner110PopBtn')),
          h(PopoverContent, { portalContainer: swapInner110 }, 'Inner 110 Popover'),
        ),
        h(
          Tooltip,
          { open: true },
          h(TooltipTrigger, { asChild: true }, h(Button, null, 'SwapTipBtn')),
          h(TooltipContent, { portalContainer: target }, 'Swappable Container Tip'),
        ),
      );
    }
    const swapTipView = render(h(DynamicTooltipPortalHarness, { target: null }));
    const swappedTipHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="tooltip-content"]'),
    )
      .find((el) => el.textContent?.includes('Swappable Container Tip'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(swappedTipHost && Number(swappedTipHost.style.zIndex || '0') === 51);
    swapTipView.rerender(h(DynamicTooltipPortalHarness, { target: swapOuter20 }));
    assert.ok(
      swappedTipHost.parentElement === swapOuter20 &&
        Number(swappedTipHost.style.zIndex || '0') > 110,
      'Dynamically swapping open tooltip portalContainer into outer-20 above inner-110 must recompute z-index > 110',
    );
    cleanup();
    swapOuter20.remove();

    // Temporarily detaching and reattaching a page tooltip container preserves registration
    // so an open body Dialog rises back above the reattached z-80 tooltip container.
    const detachTip80 = document.createElement('div');
    detachTip80.style.position = 'relative';
    detachTip80.style.zIndex = '80';
    document.body.appendChild(detachTip80);
    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(DialogContent, null, h(DialogTitle, null, 'Body Dialog Over Reattachable Tip')),
        ),
        h(
          Tooltip,
          { open: true },
          h(TooltipTrigger, { asChild: true }, h(Button, null, 'ReattachTipBtn')),
          h(TooltipContent, { portalContainer: detachTip80 }, 'Reattachable 80 Tip'),
        ),
      ),
    );
    const reattachDialogHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Body Dialog Over Reattachable Tip'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(reattachDialogHost && Number(reattachDialogHost.style.zIndex || '50') > 80);
    detachTip80.remove();
    await act(async () => {
      await Promise.resolve();
    });
    document.body.appendChild(detachTip80);
    await act(async () => {
      await Promise.resolve();
    });
    assert.ok(
      Number(reattachDialogHost.style.zIndex || '50') > 80,
      'Reattaching a temporarily detached z-80 tooltip container must restore body Dialog layer > 80',
    );
    cleanup();
    detachTip80.remove();

    // Shared outer-60 wrapper: Dialog A in inner-80 child + Dialog B directly in outer-60
    // raises Dialog B > 80 inside outer-60 so A's scrim stays behind B.
    const sharedOuter60 = document.createElement('div');
    sharedOuter60.style.position = 'relative';
    sharedOuter60.style.zIndex = '60';
    const sharedInner80 = document.createElement('div');
    sharedInner80.style.position = 'relative';
    sharedInner80.style.zIndex = '80';
    sharedOuter60.appendChild(sharedInner80);
    document.body.appendChild(sharedOuter60);
    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: sharedInner80 },
            h(DialogTitle, null, 'Shared Inner 80 A'),
            h(Button, null, 'InnerA80'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: sharedOuter60 },
            h(DialogTitle, null, 'Shared Direct 60 B'),
            h(Button, null, 'DirectB60'),
          ),
        ),
      ),
    );
    const direct60BHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Shared Direct 60 B'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(
      direct60BHost && Number(direct60BHost.style.zIndex || '50') > 80,
      'Dialog B directly inside shared outer-60 must outrank Dialog A in sibling inner-80 (> 80)',
    );
    cleanup();
    sharedOuter60.remove();

    // Shared outer-60 wrapper with background Tooltip in inner-80 child + Dialog B directly in outer-60
    // raises Dialog B > 80 inside outer-60 so A's tooltip stays behind B.
    const sharedTipOuter60 = document.createElement('div');
    sharedTipOuter60.style.position = 'relative';
    sharedTipOuter60.style.zIndex = '60';
    const sharedTipInner80 = document.createElement('div');
    sharedTipInner80.style.position = 'relative';
    sharedTipInner80.style.zIndex = '80';
    sharedTipOuter60.appendChild(sharedTipInner80);
    document.body.appendChild(sharedTipOuter60);
    render(
      h(
        Providers,
        null,
        h(
          Tooltip,
          { open: true },
          h(TooltipTrigger, { asChild: true }, h(Button, null, 'BgTip80Btn')),
          h(TooltipContent, { portalContainer: sharedTipInner80 }, 'Background Inner 80 Tip'),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: sharedTipOuter60 },
            h(DialogTitle, null, 'Direct 60 Over Bg Tip 80'),
            h(Button, null, 'DirectB60Tip'),
          ),
        ),
      ),
    );
    const direct60OverBgTipHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Direct 60 Over Bg Tip 80'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.ok(
      direct60OverBgTipHost && Number(direct60OverBgTipHost.style.zIndex || '50') > 80,
      'Dialog B directly inside shared outer-60 must outrank background tooltip in sibling inner-80 (> 80)',
    );
    cleanup();
    sharedTipOuter60.remove();

    // Plain container control stays visible; transform / individual translate / stylesheet flex z-20
    // stacking contexts hide body-portaled A; static non-flex z-20 does not create a stacking context.
    const plainWrapper = document.createElement('div');
    document.body.appendChild(plainWrapper);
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
            h(DialogTitle, null, 'Body Before Plain Wrapper'),
            h(Button, null, 'Aplain'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: plainWrapper },
            h(DialogTitle, null, 'Plain Wrapper B'),
            h(Button, null, 'Bplain'),
          ),
        ),
      ),
    );
    const bodyBeforePlainHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Body Before Plain Wrapper'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.notEqual(
      bodyBeforePlainHost?.style.visibility,
      'hidden',
      'Control check: plain unstyled wrapper must NOT trigger false stacking-context occlusion on A',
    );
    cleanup();
    plainWrapper.remove();

    const transformWrapper = document.createElement('div');
    transformWrapper.style.transform = 'translateZ(0)';
    document.body.appendChild(transformWrapper);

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
            h(DialogTitle, null, 'Body Before Transform'),
            h(Button, null, 'A'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: transformWrapper },
            h(DialogTitle, null, 'Transformed B'),
            h(Button, null, 'B'),
          ),
        ),
      ),
    );
    const bodyBeforeTransformHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Body Before Transform'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.equal(
      bodyBeforeTransformHost?.style.visibility,
      'hidden',
      'Body-portaled Dialog A must hide when foreground Dialog B is trapped inside transform stacking context',
    );
    cleanup();
    transformWrapper.remove();

    const translateWrapper = document.createElement('div');
    translateWrapper.style.setProperty('translate', '1px');
    document.body.appendChild(translateWrapper);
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
            h(DialogTitle, null, 'Body Before Translate'),
            h(Button, null, 'Atrans'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: translateWrapper },
            h(DialogTitle, null, 'Translate B'),
            h(Button, null, 'Btrans'),
          ),
        ),
      ),
    );
    const bodyBeforeTranslateHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Body Before Translate'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.equal(
      bodyBeforeTranslateHost?.style.visibility,
      'hidden',
      'Body-portaled Dialog A must hide when foreground Dialog B is trapped inside individual translate context',
    );
    cleanup();
    translateWrapper.remove();

    const flexCss = document.createElement('style');
    flexCss.textContent =
      '.uis-flex-parent { display: flex; } .uis-block-parent { display: block; } .uis-static-z20 { z-index: 20; }';
    document.head.appendChild(flexCss);

    const flexRow = document.createElement('div');
    flexRow.className = 'uis-flex-parent';
    const flexItemZ20 = document.createElement('div');
    flexItemZ20.className = 'uis-static-z20';
    flexRow.appendChild(flexItemZ20);
    document.body.appendChild(flexRow);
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
            h(DialogTitle, null, 'Body Before Flex Item'),
            h(Button, null, 'Aflex'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: flexItemZ20 },
            h(DialogTitle, null, 'Flex Item B'),
            h(Button, null, 'Bflex'),
          ),
        ),
      ),
    );
    const bodyBeforeFlexHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Body Before Flex Item'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.equal(
      bodyBeforeFlexHost?.style.visibility,
      'hidden',
      'Body-portaled Dialog A must hide when foreground Dialog B is inside a static flex item with stylesheet z-index: 20',
    );
    cleanup();
    flexRow.remove();

    const blockBox = document.createElement('div');
    blockBox.className = 'uis-block-parent';
    const staticBlockZ20 = document.createElement('div');
    staticBlockZ20.className = 'uis-static-z20';
    blockBox.appendChild(staticBlockZ20);
    document.body.appendChild(blockBox);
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
            h(DialogTitle, null, 'Body Before Static Block'),
            h(Button, null, 'Ablock'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: staticBlockZ20 },
            h(DialogTitle, null, 'Static Block B'),
            h(Button, null, 'Bblock'),
          ),
        ),
      ),
    );
    const bodyBeforeBlockHost = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Body Before Static Block'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.notEqual(
      bodyBeforeBlockHost?.style.visibility,
      'hidden',
      'Static non-flex/non-grid element with stylesheet z-index: 20 must NOT create a false stacking context',
    );
    cleanup();
    blockBox.remove();
    flexCss.remove();

    const outerBg40 = document.createElement('div');
    outerBg40.style.position = 'relative';
    outerBg40.style.zIndex = '40';
    const outerFg60 = document.createElement('div');
    outerFg60.style.position = 'relative';
    outerFg60.style.zIndex = '60';
    const innerFg1 = document.createElement('div');
    innerFg1.style.position = 'relative';
    innerFg1.style.zIndex = '1';
    outerFg60.appendChild(innerFg1);
    document.body.append(outerBg40, outerFg60);

    render(
      h(
        Providers,
        null,
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: outerBg40 },
            h(DialogTitle, null, 'Outer 40 Modal'),
            h(Button, null, 'A40'),
          ),
        ),
        h(
          Dialog,
          { open: true },
          h(
            DialogContent,
            { portalContainer: innerFg1 },
            h(DialogTitle, null, 'Outer 60 Inner 1 Modal'),
            h(Button, null, 'B60'),
          ),
        ),
      ),
    );
    const outer40Host = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]'),
    )
      .find((el) => el.textContent?.includes('Outer 40 Modal'))
      ?.closest<HTMLElement>('[data-uis-portal-host]');
    assert.notEqual(
      outer40Host?.style.visibility,
      'hidden',
      'Outer context A=40 beneath outer B=60 (inner 1) must stay visible without false occlusion',
    );
    cleanup();
    outerBg40.remove();
    outerFg60.remove();
  });
});

describe('UIS-P2 Toaster and toast', () => {
  it('uses single polite/assertive Radix announcer, BottomTabs clearance, F8 guard, and localized labels', async () => {
    const focusBtnRef = createRef<HTMLButtonElement>();
    render(h(Providers, null, h(Button, { ref: focusBtnRef }, 'Keep focus'), h(Toaster)));

    const focusBtn = focusBtnRef.current!;
    focusBtn.focus();
    fireEvent.keyDown(document, { key: 'F8', code: 'F8', bubbles: true });
    assert.ok(
      document.activeElement === focusBtn,
      'F8 must not steal focus when zero toasts are active',
    );

    const viewport = document.querySelector('ol')!;
    assert.ok(viewport);
    assert.match(viewport.className, /bottom-\[calc\(4\.5rem\+env\(safe-area-inset-bottom\)\)\]/);

    const waitForAnnouncer = async (live: 'polite' | 'assertive', pattern: RegExp) => {
      const deadline = Date.now() + 1000;
      while (Date.now() < deadline) {
        const announcers = Array.from(document.querySelectorAll('[role="status"][aria-live]'));
        if (
          announcers.length === 1 &&
          announcers[0]?.getAttribute('aria-live') === live &&
          pattern.test(announcers[0]?.textContent ?? '')
        ) {
          return announcers[0]!;
        }
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 15));
        });
      }
      const finalAnnouncers = Array.from(document.querySelectorAll('[role="status"][aria-live]'));
      assert.equal(finalAnnouncers.length, 1);
      assert.equal(finalAnnouncers[0]?.getAttribute('aria-live'), live);
      assert.match(finalAnnouncers[0]?.textContent ?? '', pattern);
      return finalAnnouncers[0]!;
    };

    act(() => {
      toast.success('Profile updated');
    });

    const region = document.querySelector('[role="region"][aria-label]')!;
    assert.match(region.getAttribute('aria-label') ?? '', /Notifications \(F8\)/);

    const politeToast = document.querySelector('[data-slot="toast"][data-tone="success"]')!;
    assert.ok(politeToast);
    assert.equal(
      politeToast.getAttribute('aria-live'),
      null,
      'No duplicate aria-live on toast root',
    );

    await waitForAnnouncer('polite', /Profile updated/);

    act(() => {
      toast.dismiss();
      toast.error('Save failed', { description: 'Try again later.' });
    });

    const assertiveAnnouncer = await waitForAnnouncer('assertive', /Save failed/);
    assert.match(assertiveAnnouncer.textContent ?? '', /Try again later\./);

    // Dismissing the last toast via keyboard after F8 must restore focus to previous page control.
    const toastCloseBtn = document.querySelector<HTMLButtonElement>(
      '[data-slot="toast"] button[aria-label="Close"]',
    )!;
    assert.ok(toastCloseBtn);
    focusBtn.focus();
    fireEvent.keyDown(document, { key: 'F8', code: 'F8', bubbles: true });
    toastCloseBtn.focus();
    fireEvent.click(toastCloseBtn);
    assert.equal(document.querySelector('[data-slot="toast"]') === null, true);
    assert.ok(
      document.activeElement === focusBtn,
      'Closing the last toast from viewport must restore focus to prior page control',
    );

    // Programmatic toast.dismiss(id) / toast.dismiss() while focus is inside viewport also restores focus.
    let progToastId = '';
    act(() => {
      progToastId = toast.success('Programmatic');
    });
    const progCloseBtn = document.querySelector<HTMLButtonElement>(
      '[data-slot="toast"] button[aria-label="Close"]',
    )!;
    assert.ok(progCloseBtn);
    focusBtn.focus();
    fireEvent.keyDown(document, { key: 'F8', code: 'F8', bubbles: true });
    progCloseBtn.focus();
    act(() => {
      toast.dismiss(progToastId);
    });
    assert.equal(document.querySelector('[data-slot="toast"]') === null, true);
    assert.ok(
      document.activeElement === focusBtn,
      'Programmatic toast.dismiss(id) from viewport must restore focus to prior page control',
    );

    // Multi-toast stack: dismissing focused toast programmatically keeps focus inside viewport
    // until the final toast dismisses, then restores focus to prior page control.
    let toastId1 = '';
    let toastId2 = '';
    act(() => {
      toastId1 = toast.success('First stacked');
      toastId2 = toast.success('Second stacked');
    });
    const stackedButtons = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="toast"] button[aria-label="Close"]',
      ),
    );
    assert.equal(stackedButtons.length, 2);
    focusBtn.focus();
    fireEvent.keyDown(document, { key: 'F8', code: 'F8', bubbles: true });
    stackedButtons[0]!.focus();
    act(() => {
      toast.dismiss(toastId1);
    });
    const remainingToasts = document.querySelectorAll('[data-slot="toast"]');
    assert.equal(remainingToasts.length, 1);
    assert.ok(
      viewport.contains(document.activeElement),
      'Programmatic dismiss of one toast in a stack must keep focus inside toast viewport',
    );
    act(() => {
      toast.dismiss(toastId2);
    });
    assert.equal(document.querySelector('[data-slot="toast"]') === null, true);
    assert.ok(
      document.activeElement === focusBtn,
      'Dismissing final stacked toast must restore focus to prior page control',
    );

    // Replacing the last toast in one React batch must keep focus inside replacement toast, not body.
    let replaceId1 = '';
    let replaceId2 = '';
    act(() => {
      replaceId1 = toast.success('Before replace');
    });
    const beforeReplaceClose = document.querySelector<HTMLButtonElement>(
      '[data-slot="toast"] button[aria-label="Close"]',
    )!;
    assert.ok(beforeReplaceClose);
    focusBtn.focus();
    fireEvent.keyDown(document, { key: 'F8', code: 'F8', bubbles: true });
    beforeReplaceClose.focus();
    act(() => {
      toast.dismiss(replaceId1);
      replaceId2 = toast.success('Saved');
    });
    assert.match(document.querySelector('[data-slot="toast"]')?.textContent ?? '', /Saved/);
    assert.ok(
      viewport.contains(document.activeElement),
      'Same-batch toast replacement must keep focus inside replacement toast rather than dropping to body',
    );
    act(() => {
      toast.dismiss(replaceId2);
    });
    assert.ok(
      document.activeElement === focusBtn,
      'Dismissing replaced toast restores focus to prior page control',
    );

    // Same-batch replace + explicit page control focus must NOT be overridden back into toast viewport.
    let replaceId3 = '';
    let replaceId4 = '';
    act(() => {
      replaceId3 = toast.success('Keep page focus before');
    });
    const keepClose = document.querySelector<HTMLButtonElement>(
      '[data-slot="toast"] button[aria-label="Close"]',
    )!;
    assert.ok(keepClose);
    keepClose.focus();
    act(() => {
      toast.dismiss(replaceId3);
      replaceId4 = toast.success('Keep page focus after');
      focusBtn.focus();
    });
    assert.ok(
      document.activeElement === focusBtn,
      'Explicit page focus in the same batch as toast replacement must not be stolen back to viewport',
    );
    act(() => {
      toast.dismiss(replaceId4);
    });

    // Multi-toast batch: dismissing toast 3 while deliberately focusing toast 2 stays on toast 2.
    let stack3Id1 = '';
    let stack3Id2 = '';
    let stack3Id3 = '';
    act(() => {
      stack3Id1 = toast.success('One');
      stack3Id2 = toast.success('Two');
      stack3Id3 = toast.success('Three');
    });
    const stack3Buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="toast"] button[aria-label="Close"]',
      ),
    );
    assert.equal(stack3Buttons.length, 3);
    stack3Buttons[2]!.focus();
    act(() => {
      toast.dismiss(stack3Id3);
      stack3Buttons[1]!.focus();
    });
    assert.ok(
      document.activeElement === stack3Buttons[1],
      'Deliberate focus on a surviving toast in the same batch must not be overridden to another toast',
    );
    act(() => {
      toast.dismiss(stack3Id1);
      toast.dismiss(stack3Id2);
    });

    // Switch to French locale on a fresh LocaleProvider and verify localized labels
    // (temporarily override providerLabel to ensure ToastPrimitive.Provider reads it).
    const originalProviderLabel = fr['toast.providerLabel'];
    (fr as { 'toast.providerLabel': string })['toast.providerLabel'] = 'Avis';
    try {
      toast.dismiss();
      cleanup();
      setActiveLocale('fr');
      render(h(Providers, null, h(Toaster)));
      act(() => {
        toast.success('Enregistré');
      });
      const frRegion = document.querySelector('[role="region"][aria-label]')!;
      assert.match(frRegion.getAttribute('aria-label') ?? '', /Notifications \(touche F8\)/);
      await waitForAnnouncer('polite', /Avis.*Enregistré/);
      assert.ok(document.querySelector('button[aria-label="Fermer"]') !== null);
    } finally {
      (fr as { 'toast.providerLabel': string })['toast.providerLabel'] = originalProviderLabel;
    }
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
    assert.match(tabs[0]?.className ?? '', /\brounded-md\b/);
    assert.equal(/\brounded-sm\b/.test(tabs[0]?.className ?? ''), false);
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

  it('enforces zero zinc-*, zero light:*, and zero slash-opacity CSS variable modifiers in ui/', () => {
    const nextDir = join(fileURLToPath(new URL('../src/components/ui', import.meta.url)));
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

describe('UIS-P3 Sheet.tsx Escape precedence and reduced-motion settlement', () => {
  const flushMicrotasks = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
  };

  it('yields capture Escape while DropdownMenu is open and enforces menu -> sheet -> viewer precedence', async () => {
    let viewerClosedCount = 0;
    const onWindowKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') viewerClosedCount += 1;
    };
    window.addEventListener('keydown', onWindowKeyDown);

    function Harness(): ReactElement {
      const [stop, setStop] = useState(1);
      const [menuOpen, setMenuOpen] = useState(true);
      return h(
        Providers,
        null,
        h(GallerySheet, {
          stop,
          onStopChange: setStop,
          stops: [60, 200, 420],
          layerFrom: 1,
          label: 'Viewer controls',
          children: h(
            Fragment,
            null,
            h('div', { 'data-testid': 'sheet-stop' }, String(stop)),
            h(
              DropdownMenu,
              { open: menuOpen, onOpenChange: setMenuOpen },
              h(DropdownMenuTrigger, { asChild: true }, h('button', { type: 'button' }, 'Actions')),
              h(
                DropdownMenuContent,
                null,
                h(DropdownMenuItem, { onSelect: () => {} }, 'Copy link'),
              ),
            ),
          ),
        }),
      );
    }

    try {
      const view = render(h(Harness));
      assert.ok(
        document.body.querySelector('[role="menu"][data-state="open"]'),
        'DropdownMenu must start open above Sheet',
      );

      // 1st Escape: closes menu only; Sheet remains at stop 1; viewer stays open.
      document.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      await flushMicrotasks();
      assert.equal(
        document.body.querySelector('[role="menu"][data-state="open"]'),
        null,
        '1st Escape must close DropdownMenu',
      );
      assert.equal(view.getByTestId('sheet-stop').textContent, '1');
      assert.equal(viewerClosedCount, 0);

      // 2nd Escape: closes Sheet (drops to stop 0), stops propagation so viewer stays open.
      document.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      await flushMicrotasks();
      assert.equal(view.getByTestId('sheet-stop').textContent, '0');
      assert.equal(viewerClosedCount, 0);

      // 3rd Escape: reaches window listener to close viewer.
      document.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      await flushMicrotasks();
      assert.equal(viewerClosedCount, 1);
    } finally {
      window.removeEventListener('keydown', onWindowKeyDown);
    }
  });

  it('commits stop change immediately under prefers-reduced-motion: reduce', () => {
    mediaController.setReducedMotion(true);
    let currentStop = 1;

    function Harness(): ReactElement {
      const [stop, setStop] = useState(1);
      return h(
        Providers,
        null,
        h(GallerySheet, {
          stop,
          onStopChange: (next: number) => {
            currentStop = next;
            setStop(next);
          },
          stops: [60, 300],
          label: 'Caption sheet',
          children: h('div', null, 'Content'),
        }),
      );
    }

    render(h(Harness));
    const dialog = document.body.querySelector('[role="dialog"][aria-label="Caption sheet"]');
    assert.ok(dialog);
    const grip = dialog.querySelector('button[aria-expanded="true"]') as HTMLButtonElement | null;
    assert.ok(grip, 'Grip button must exist on expanded two-stop Sheet');
    fireEvent.click(grip);

    assert.equal(
      currentStop,
      0,
      'Sheet must commit stop synchronously when prefers-reduced-motion is reduce',
    );
  });

  it('does not loop overlay visibility sync when opening Select alongside FieldError and dynamic FieldDescription', async () => {
    const view = render(
      h(
        Providers,
        null,
        h(
          'form',
          null,
          h(
            Field,
            { id: 'storage-field' },
            h(FieldLabel, null, 'Storage'),
            h(
              Select,
              { defaultValue: 'drive' },
              h(
                FieldControl,
                null,
                h(SelectTrigger, { 'aria-label': 'Storage' }, h(SelectValue, null)),
              ),
              h(
                SelectContent,
                null,
                h(SelectItem, { value: 'drive' }, 'Google Drive'),
                h(SelectItem, { value: 'local' }, 'Photos on disk'),
              ),
            ),
            h(FieldDescription, null, 'Reads from ', h('a', { href: '#add' }, 'Add storage')),
          ),
          h(
            Field,
            { id: 'folder-field', error: 'Enter the Drive folder.' },
            h(FieldLabel, null, 'Folder'),
            h(FieldControl, null, h(Input, { value: '', onChange: () => {} })),
            h(FieldError, null),
          ),
        ),
      ),
    );

    const trigger = view.getByRole('combobox', { name: 'Storage' });
    const initialDescribedBy = trigger.getAttribute('aria-describedby');
    assert.ok(initialDescribedBy, 'SelectTrigger should carry FieldDescription id');

    let mutationsObserved = 0;
    const observer = new dom.window.MutationObserver((records) => {
      mutationsObserved += records.length;
    });
    observer.observe(document.documentElement, {
      attributes: true,
      childList: true,
      subtree: true,
    });

    try {
      fireEvent.keyDown(trigger, { key: 'Enter' });
      await flushMicrotasks();
      await new Promise((resolve) => setTimeout(resolve, 25));

      assert.equal(trigger.getAttribute('data-state'), 'open', 'Select must open cleanly');
      assert.equal(
        trigger.getAttribute('aria-describedby'),
        initialDescribedBy,
        'Masking the background subtree must not strip FieldDescription aria-describedby',
      );
      assert.ok(
        mutationsObserved < 250,
        `Expected bounded DOM mutations on Select open, saw ${mutationsObserved}`,
      );
    } finally {
      observer.disconnect();
    }
  });

  it('does not let an open Tooltip allow Escape past expanded GallerySheet to the viewer', async () => {
    let viewerClosedCount = 0;
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        viewerClosedCount += 1;
      }
    };
    window.addEventListener('keydown', onWindowKeyDown);

    function Harness(): ReactElement {
      const [stop, setStop] = useState(1);
      return h(
        Providers,
        null,
        h(
          Tooltip,
          { open: true },
          h(TooltipTrigger, { asChild: true }, h(Button, null, 'Trigger')),
          h(TooltipContent, null, 'Hint'),
        ),
        h(GallerySheet, {
          stop,
          onStopChange: setStop,
          stops: [60, 300],
          layerFrom: 1,
          label: 'Caption sheet',
          children: h('span', { 'data-testid': 'sheet-stop' }, String(stop)),
        }),
      );
    }

    try {
      const view = render(h(Harness));
      assert.ok(document.body.querySelector('[data-slot="tooltip-content"]'));

      document.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      await flushMicrotasks();

      assert.equal(
        view.getByTestId('sheet-stop').textContent,
        '0',
        'Escape with only a Tooltip open must still close the expanded Sheet',
      );
      assert.equal(viewerClosedCount, 0, 'Sheet Escape must stop propagation away from viewer');
    } finally {
      window.removeEventListener('keydown', onWindowKeyDown);
    }
  });

  it('keeps Custom date accessible name and ignores group label clicks in DateTimePicker', () => {
    mediaController.setPhone(false);
    let currentValue: string | null = null;
    const view = render(
      h(
        Providers,
        null,
        h(DateTimePicker, {
          id: 'test-expiry',
          label: 'Expires on',
          value: currentValue,
          onChange: (next: string | null) => {
            currentValue = next;
          },
          hint: 'Pick an expiry date.',
        }),
      ),
    );

    const group = view.getByRole('group', { name: 'Expires on' });
    assert.ok(group, 'Presets must be grouped under the Expires on label');
    const customButton = view.getByRole('button', { name: 'Custom date' });
    assert.ok(customButton, 'Custom date button must keep its own accessible name');
    fireEvent.click(view.getByText('Expires on'));
    assert.equal(currentValue, null, 'Clicking the group label must not change expiry');

    // Verify coarse-pointer Custom date native datetime-local label wiring too.
    mediaController.setCoarse(true);
    view.rerender(
      h(
        Providers,
        null,
        h(DateTimePicker, {
          id: 'test-expiry',
          label: 'Expires on',
          value: currentValue,
          onChange: (next: string | null) => {
            currentValue = next;
          },
          hint: 'Pick an expiry date.',
        }),
      ),
    );
    fireEvent.click(view.getByRole('button', { name: 'Custom date' }));
    const nativeInput = view.getByLabelText('Custom date') as HTMLInputElement;
    assert.equal(nativeInput.type, 'datetime-local');
  });

  it('transfers focus from DropdownMenu to inline autofocus textarea and ResponsiveDialog opener across onCloseAutoFocus', async () => {
    function Harness(): ReactElement {
      const [editing, setEditing] = useState(false);
      const [dialogOpen, setDialogOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement | null>(null);
      const textareaRef = useRef<HTMLTextAreaElement | null>(null);
      const skipMenuReturnRef = useRef(false);
      const focusTextareaRef = useRef(false);

      return h(
        Providers,
        null,
        h(
          DropdownMenu,
          null,
          h(
            DropdownMenuTrigger,
            { asChild: true },
            h(Button, { ref: triggerRef }, 'Album actions'),
          ),
          h(
            DropdownMenuContent,
            {
              onCloseAutoFocus: (event: Event) => {
                if (skipMenuReturnRef.current) {
                  skipMenuReturnRef.current = false;
                  event.preventDefault();
                  if (focusTextareaRef.current) {
                    focusTextareaRef.current = false;
                    textareaRef.current?.focus();
                  }
                }
              },
            },
            h(
              DropdownMenuItem,
              {
                onSelect: () => {
                  skipMenuReturnRef.current = true;
                  focusTextareaRef.current = true;
                  setEditing(true);
                },
              },
              'Edit the album description',
            ),
            h(
              DropdownMenuItem,
              {
                onSelect: () => {
                  skipMenuReturnRef.current = true;
                  setDialogOpen(true);
                },
              },
              'Share album',
            ),
          ),
        ),
        editing &&
          h('textarea', {
            ref: textareaRef,
            'aria-label': 'Album description',
            autoFocus: true,
          }),
        h(ResponsiveDialog, {
          open: dialogOpen,
          onClose: () => setDialogOpen(false),
          openerRef: triggerRef,
          title: 'Share album',
          children: h(Input, { 'aria-label': 'Share label', autoFocus: true }),
        }),
      );
    }

    const view = render(h(Harness));
    const trigger = view.getByRole('button', { name: 'Album actions' });
    trigger.focus();

    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(trigger);
    const editItem = view.getByRole('menuitem', { name: 'Edit the album description' });
    editItem.focus();
    fireEvent.click(editItem);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
    });

    const textarea = view.getByRole('textbox', { name: 'Album description' });
    assert.equal(
      document.activeElement === textarea,
      true,
      `Inline textarea must hold focus after menu close (got ${document.activeElement?.tagName})`,
    );

    trigger.focus();
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(trigger);
    const shareItem = view.getByRole('menuitem', { name: 'Share album' });
    shareItem.focus();
    fireEvent.click(shareItem);

    const dialog = view.getByRole('dialog', { name: 'Share album' });
    assert.ok(dialog, 'Share dialog must open');
    const dialogInput = view.getByRole('textbox', { name: 'Share label' });
    fireEvent.keyDown(dialogInput, { key: 'Escape', bubbles: true, cancelable: true });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
    });

    assert.equal(
      document.activeElement === trigger,
      true,
      `Closing Share dialog must return focus to Album actions trigger (got ${document.activeElement?.tagName})`,
    );
  });
});
