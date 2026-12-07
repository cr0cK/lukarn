import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import {
  derivePalette,
  deriveUisPalette,
  paletteProperties,
  uisPaletteProperties,
} from '@lukarn/shared';
import { JSDOM } from 'jsdom';
import {
  type CSSProperties,
  type ReactNode,
  createElement as h,
  createRef,
  Fragment,
  startTransition,
  StrictMode,
  Suspense,
  useState,
} from 'react';
import { compile as compileTailwind } from 'tailwindcss';
import { findUnloweredDeclarations, lowerForLegacyEngines } from '../tools/legacy-css';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
});

const globals: Record<string, unknown> = {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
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
  DocumentFragment: dom.window.DocumentFragment,
  Text: dom.window.Text,
  Comment: dom.window.Comment,
  MutationObserver: dom.window.MutationObserver,
  Event: dom.window.Event,
  CustomEvent: dom.window.CustomEvent,
  KeyboardEvent: dom.window.KeyboardEvent,
  MouseEvent: dom.window.MouseEvent,
  PointerEvent: dom.window.MouseEvent,
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0),
  cancelAnimationFrame: (id: number) => clearTimeout(id),
};

for (const [key, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, key, {
    value,
    configurable: true,
    writable: true,
  });
}

// Radix Select / DismissableLayer polyfills missing in JSDOM.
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
const { createPortal, flushSync } = await import('react-dom');
const { cn } = await import('../src/lib/cn');
const { LocaleProvider } = await import('../src/lib/i18n');
const {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  PasswordInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Skeleton,
  Switch,
  Textarea,
} = await import('../src/components/ui/next');

const WEB = fileURLToPath(new URL('..', import.meta.url));
const NEXT_UI_DIR = join(WEB, 'src/components/ui/next');

afterEach(() => {
  cleanup();
});

describe('cn utility', () => {
  it('merges conditional classes and resolves conflicting Tailwind utilities', () => {
    const inactive = false;
    assert.equal(cn('px-2 py-1', inactive && 'hidden', 'px-4'), 'py-1 px-4');
    assert.equal(
      cn('text-sm text-muted-foreground', 'text-base'),
      'text-muted-foreground text-base',
    );
    assert.equal(cn('shadow-popover', 'shadow-none'), 'shadow-none');
    assert.equal(cn('md:shadow-popover', 'md:shadow-none'), 'md:shadow-none');
    assert.equal(cn('shadow-popover', 'shadow-dialog'), 'shadow-dialog');
  });
});

describe('UIS Tier 1 Button', () => {
  it('defaults native buttons to type="button" and forwards refs', () => {
    const ref = createRef<HTMLButtonElement>();
    const { getByRole } = render(h(Button, { ref }, 'Save'));
    const btn = getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    assert.equal(btn.type, 'button');
    assert.ok(ref.current === btn, 'expected ref to match button element');
    assert.ok(btn.className.includes('hover:text-primary-hover-foreground'));
  });

  it('shows inline spinner and enforces disabled + aria-busy while loading', () => {
    const { getByRole } = render(h(Button, { loading: true, 'aria-busy': false }, 'Saving'));
    const btn = getByRole('button', { name: 'Saving' }) as HTMLButtonElement;
    assert.equal(btn.disabled, true);
    assert.equal(btn.getAttribute('aria-busy'), 'true');
    assert.ok(btn.querySelector('svg'), 'loading button must render inline spinner svg');
  });

  it('delegates to single interactive child with asChild and forwards typed anchor ref', () => {
    const anchorRef = createRef<HTMLAnchorElement>();
    const { getByRole } = render(
      h(
        Button,
        { asChild: true, ref: anchorRef, variant: 'outline' },
        h('a', { href: '/albums' }, 'Albums'),
      ),
    );
    const link = getByRole('link', { name: 'Albums' }) as HTMLAnchorElement;
    assert.ok(anchorRef.current === link, 'expected ref to match anchor element');
    assert.equal(link.getAttribute('href'), '/albums');
    assert.equal(link.hasAttribute('disabled'), false);
    assert.equal(link.hasAttribute('type'), false);
    assert.equal(link.hasAttribute('aria-busy'), false);
    assert.equal(link.getAttribute('data-slot'), 'button');
  });

  it('preserves foreground text contrast on link hover while using --color-ring on the underline', () => {
    const { getByRole } = render(h(Button, { variant: 'link' }, 'Open'));
    const btn = getByRole('button', { name: 'Open' });
    assert.ok(btn.className.includes('text-foreground'));
    assert.ok(btn.className.includes('decoration-ring'));
    assert.equal(btn.className.includes('hover:text-ring'), false);
  });
});

describe('UIS Tier 1 Field + FieldControl accessibility wiring', () => {
  const fieldDescriptionEl = (control: Element): HTMLElement | null =>
    control.closest('[data-slot="field"]')?.querySelector('[data-slot="field-description"][id]') ??
    null;
  const fieldErrorEl = (control: Element): HTMLElement | null =>
    control.closest('[data-slot="field"]')?.querySelector('[data-slot="field-error"][id]') ?? null;

  it('wires label, merged aria-describedby, and aria-invalid onto Input', () => {
    const { getByLabelText, getByRole } = render(
      h(
        Field,
        { id: 'album-title', error: 'Title is required' },
        h(FieldLabel, null, 'Title'),
        h(
          FieldControl,
          null,
          h(Input, { 'aria-describedby': 'external-help', placeholder: 'Summer trip' }),
        ),
        h(FieldDescription, null, 'Shown in the album list.'),
        h(FieldError),
      ),
    );

    const input = getByLabelText('Title') as HTMLInputElement;
    assert.equal(input.id, 'album-title');
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    const errEl = getByRole('alert');
    const descEl = fieldDescriptionEl(input);
    assert.ok(errEl.id && errEl.id !== 'album-title-error');
    assert.ok(descEl?.id && descEl.id !== 'album-title-description');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    assert.deepEqual(describedBy.split(' '), ['external-help', errEl.id, descEl!.id]);
    assert.equal(errEl.textContent, 'Title is required');
  });

  it('does not collide generated slot IDs with sibling fields whose control ID uses -error or -description', () => {
    const { getByLabelText, getByRole } = render(
      h(
        'div',
        null,
        h(
          Field,
          { id: 'user', error: 'User invalid' },
          h(FieldLabel, null, 'Username'),
          h(FieldControl, null, h(Input)),
          h(FieldDescription, null, 'Enter account name'),
          h(FieldError),
        ),
        h(
          Field,
          null,
          h(FieldLabel, null, 'User error contact'),
          h(FieldControl, null, h(Input, { id: 'user-error' })),
        ),
      ),
    );
    const firstInput = getByLabelText('Username');
    const secondInput = getByLabelText('User error contact');
    const firstAlert = getByRole('alert');
    const firstDesc = fieldDescriptionEl(firstInput);
    assert.equal(firstInput.id, 'user');
    assert.equal(secondInput.id, 'user-error');
    assert.notEqual(firstAlert.id, 'user-error');
    assert.notEqual(firstDesc?.id, 'user-description');
    assert.equal(document.querySelectorAll('#user-error').length, 1);
    assert.equal(firstInput.getAttribute('aria-describedby'), `${firstAlert.id} ${firstDesc!.id}`);
  });

  it('preserves caller-supplied IDs on FieldControl, FieldDescription, and FieldError', () => {
    const { getByLabelText, getByRole } = render(
      h(
        Field,
        { error: 'Bad value' },
        h(FieldLabel, null, 'Notes'),
        h(FieldControl, { id: 'slot-id' }, h(Textarea)),
        h(FieldDescription, { id: 'custom-desc' }, 'Hint text'),
        h(FieldError, { id: 'custom-err' }),
      ),
    );
    const textarea = getByLabelText('Notes') as HTMLTextAreaElement;
    assert.equal(textarea.id, 'slot-id');
    assert.equal(textarea.getAttribute('aria-describedby'), 'custom-err custom-desc');
    assert.equal(getByRole('alert').id, 'custom-err');
  });

  it('forces enclosing Field error aria-invalid over child aria-invalid={false} and omits dangling error aria-describedby when FieldError is absent', () => {
    const { getByLabelText } = render(
      h(
        Field,
        { error: 'Invalid input' },
        h(FieldLabel, null, 'Email'),
        h(FieldControl, null, h(Input, { 'aria-invalid': false })),
      ),
    );
    const input = getByLabelText('Email') as HTMLInputElement;
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(input.hasAttribute('aria-describedby'), false);
  });

  it('renders FieldError numeric zero consistently and treats boolean children as absent', async () => {
    const { getByLabelText, getByRole, queryByRole, rerender } = render(
      h(
        Field,
        { id: 'num-err' },
        h(FieldLabel, null, 'Count'),
        h(FieldControl, null, h(Input)),
        h(FieldError, null, 0),
      ),
    );
    const input = getByLabelText('Count') as HTMLInputElement;
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    const numAlertId = getByRole('alert').id;
    assert.match(numAlertId, /-error$/);
    assert.equal(input.getAttribute('aria-describedby'), numAlertId);
    assert.equal(getByRole('alert').textContent, '0');

    rerender(
      h(
        Field,
        { id: 'num-err', error: 'Fallback error' },
        h(FieldLabel, null, 'Count'),
        h(FieldControl, null, h(Input)),
        h(FieldDescription, null, false, false),
        h(FieldError, null, true),
      ),
    );
    assert.equal(getByRole('alert').textContent, 'Fallback error');
    assert.equal(input.getAttribute('aria-describedby'), numAlertId);
    assert.equal(fieldDescriptionEl(input)?.outerHTML ?? null, null);

    rerender(
      h(
        Field,
        { id: 'num-err', error: 'Fallback error' },
        h(FieldLabel, null, 'Count'),
        h(FieldControl, null, h(Input)),
        h(FieldDescription, null, h(Fragment, null, false, null)),
        h(FieldError, null, false, h(Fragment, null, false, '')),
      ),
    );
    assert.equal(getByRole('alert').textContent, 'Fallback error');
    assert.equal(fieldDescriptionEl(input)?.outerHTML ?? null, null);

    rerender(
      h(
        Field,
        { id: 'num-err' },
        h(FieldLabel, null, 'Count'),
        h(FieldControl, null, h(Input)),
        h(FieldError, null, false, 0),
      ),
    );
    assert.equal(getByRole('alert').textContent, '0');

    rerender(
      h(
        Field,
        { id: 'num-err', error: 'Fallback error' },
        h(FieldLabel, null, 'Count'),
        h(FieldControl, null, h(Input)),
        h(FieldDescription, null, new Set()),
        h(FieldError, null, new Set()),
      ),
    );
    assert.equal(getByRole('alert').textContent, 'Fallback error');
    assert.equal(fieldDescriptionEl(input)?.outerHTML ?? null, null);

    function* textGenerator(text: string): Generator<string> {
      yield text;
    }
    function* emptyGenerator(): Generator<string> {}

    rerender(
      h(
        Field,
        { id: 'num-err', error: 'Fallback error' },
        h(FieldLabel, null, 'Count'),
        h(FieldControl, null, h(Input)),
        h(FieldDescription, null, textGenerator('Generated hint')),
        h(FieldError, null, textGenerator('Generated error')),
      ),
    );
    assert.equal(fieldDescriptionEl(input)?.textContent, 'Generated hint');
    assert.equal(getByRole('alert').textContent, 'Generated error');

    rerender(
      h(
        Field,
        { id: 'num-err', error: 'Fallback error' },
        h(FieldLabel, null, 'Count'),
        h(FieldControl, null, h(Input)),
        h(FieldDescription, null, emptyGenerator()),
        h(FieldError, null, emptyGenerator()),
      ),
    );
    assert.equal(fieldDescriptionEl(input)?.outerHTML ?? null, null);
    assert.equal(getByRole('alert').textContent, 'Fallback error');

    const wrappedDesc = { [Symbol.iterator]: () => textGenerator('Wrapped hint') };
    const wrappedErr = { [Symbol.iterator]: () => textGenerator('Wrapped error') };
    rerender(
      h(
        StrictMode,
        null,
        h(
          Field,
          { id: 'num-err', error: 'Fallback error' },
          h(FieldLabel, null, 'Count'),
          h(FieldControl, null, h(Input)),
          h(FieldDescription, null, wrappedDesc),
          h(FieldError, null, wrappedErr),
        ),
      ),
    );
    assert.equal(fieldDescriptionEl(getByLabelText('Count'))?.textContent, 'Wrapped hint');
    assert.equal(getByRole('alert').textContent, 'Wrapped error');

    function callableIterable(text: string): Iterable<string> {
      let emitted = false;
      const fnIterator = Object.assign(() => undefined, {
        next(): IteratorResult<string> {
          if (emitted) return { done: true, value: undefined };
          emitted = true;
          return { done: false, value: text };
        },
      });
      return { [Symbol.iterator]: () => fnIterator };
    }

    rerender(
      h(
        StrictMode,
        null,
        h(
          Field,
          { id: 'num-err', error: 'Fallback error' },
          h(FieldLabel, null, 'Count'),
          h(FieldControl, null, h(Input)),
          h(FieldDescription, null, callableIterable('Callable hint')),
          h(FieldError, null, callableIterable('Callable error')),
        ),
      ),
    );
    assert.equal(fieldDescriptionEl(getByLabelText('Count'))?.textContent, 'Callable hint');
    assert.equal(getByRole('alert').textContent, 'Callable error');

    let currentHint: string | null = 'Old hint';
    let currentError: string | null = 'Name is required';
    const makeReusable = (readValue: () => string | null): Iterable<string> => {
      let done = false;
      const cursor = Object.assign(() => undefined, {
        next(): IteratorResult<string> {
          const val = readValue();
          if (done || val === null) {
            done = true;
            return { done: true, value: undefined };
          }
          done = true;
          return { done: false, value: val };
        },
      });
      return {
        [Symbol.iterator]() {
          done = false;
          return cursor;
        },
      };
    };
    const reusableDesc = makeReusable(() => currentHint);
    const reusableErr = makeReusable(() => currentError);
    const renderReusable = (hint: string | null, err: string | null) => {
      currentHint = hint;
      currentError = err;
      rerender(
        h(
          StrictMode,
          null,
          h(
            Field,
            { id: 'num-err' },
            h(FieldLabel, null, 'Count'),
            h(FieldControl, null, h(Input)),
            h(FieldDescription, null, reusableDesc),
            h(FieldError, null, reusableErr),
          ),
        ),
      );
    };
    renderReusable('Old hint', 'Name is required');
    const liveInput = getByLabelText('Count') as HTMLInputElement;
    assert.equal(fieldDescriptionEl(liveInput)?.textContent, 'Old hint');
    assert.equal(getByRole('alert').textContent, 'Name is required');
    assert.equal(liveInput.getAttribute('aria-invalid'), 'true');
    renderReusable('New hint', 'Updated error');
    assert.equal(fieldDescriptionEl(liveInput)?.textContent, 'New hint');
    assert.equal(getByRole('alert').textContent, 'Updated error');
    renderReusable(null, null);
    assert.equal(fieldDescriptionEl(liveInput)?.outerHTML ?? null, null);
    assert.equal(queryByRole('alert')?.outerHTML ?? null, null);
    assert.equal(liveInput.hasAttribute('aria-invalid'), false);
    assert.equal(liveInput.hasAttribute('aria-describedby'), false);

    // Cursor populated once per update (not reset inside [Symbol.iterator]()) exercises the
    // StrictMode replay cache hit AND must still evict cleanly when cleared on the next update.
    const makeOncePerUpdateCursor = () => {
      let queued: string | null = null;
      let consumed = true;
      const cursor = {
        next(): IteratorResult<string> {
          if (consumed || queued === null) {
            consumed = true;
            return { done: true, value: undefined };
          }
          consumed = true;
          return { done: false, value: queued };
        },
      };
      return {
        set(next: string | null) {
          queued = next;
          consumed = false;
        },
        iterable: { [Symbol.iterator]: () => cursor } as Iterable<string>,
      };
    };
    const onceHint = makeOncePerUpdateCursor();
    const onceErr = makeOncePerUpdateCursor();
    const renderOncePerUpdate = (hint: string | null, err: string | null) => {
      onceHint.set(hint);
      onceErr.set(err);
      rerender(
        h(
          StrictMode,
          null,
          h(
            Field,
            { id: 'once-err' },
            h(FieldLabel, null, 'Once count'),
            h(FieldControl, null, h(Input)),
            h(FieldDescription, null, onceHint.iterable),
            h(FieldError, null, onceErr.iterable),
          ),
        ),
      );
    };
    renderOncePerUpdate('Once hint', 'Once error');
    const onceInput = getByLabelText('Once count');
    assert.equal(fieldDescriptionEl(onceInput)?.textContent, 'Once hint');
    assert.equal(getByRole('alert').textContent, 'Once error');
    assert.equal(onceInput.getAttribute('aria-invalid'), 'true');
    assert.equal(
      onceInput.getAttribute('aria-describedby'),
      `${getByRole('alert').id} ${fieldDescriptionEl(onceInput)!.id}`,
    );

    renderOncePerUpdate(null, null);
    assert.equal(fieldDescriptionEl(onceInput)?.outerHTML ?? null, null);
    assert.equal(queryByRole('alert')?.outerHTML ?? null, null);
    assert.equal(onceInput.hasAttribute('aria-invalid'), false);
    assert.equal(onceInput.hasAttribute('aria-describedby'), false);

    // Outside StrictMode, registering a caller-supplied control id on mount still preserves
    // one-shot wrapped iterators (returning the same generator instance) through the
    // synchronous Field re-render.
    cleanup();
    const mountHintGen = textGenerator('Mount hint');
    const mountErrGen = textGenerator('Mount error');
    const wrappedMountHint = { [Symbol.iterator]: () => mountHintGen };
    const wrappedMountErr = { [Symbol.iterator]: () => mountErrGen };
    const customMount = render(
      h(
        Field,
        { id: 'ignored-mount' },
        h(FieldLabel, null, 'Custom control'),
        h(FieldControl, null, h(Input, { id: 'custom-mount' })),
        h(FieldDescription, null, wrappedMountHint),
        h(FieldError, null, wrappedMountErr),
      ),
    );
    const customMountInput = customMount.getByLabelText('Custom control');
    const customMountDesc = fieldDescriptionEl(customMountInput);
    const customMountAlert = customMount.getByRole('alert');
    assert.equal(customMountDesc?.textContent, 'Mount hint');
    assert.equal(customMountAlert.textContent, 'Mount error');
    assert.equal(customMountInput.getAttribute('aria-invalid'), 'true');
    assert.equal(
      customMountInput.getAttribute('aria-describedby'),
      `${customMountAlert.id} ${customMountDesc!.id}`,
    );

    // Keeping a FieldDescription element stable while updating only the enclosing Field's
    // props (such as error or id) must preserve committed generator hints rather than re-draining
    // them, while replacing Field or FieldDescription props clears both nodes cleanly.
    for (const useStrict of [false, true]) {
      cleanup();
      const stableDescEl = h(FieldDescription, null, textGenerator('Stable hint'));
      const stableInitial = h(
        Field,
        { id: 'field-a' },
        h(FieldLabel, null, 'Reused field'),
        h(FieldControl, null, h(Input)),
        stableDescEl,
      );
      const stableView = render(useStrict ? h(StrictMode, null, stableInitial) : stableInitial);
      const reusedInput = stableView.getByLabelText('Reused field');
      assert.equal(fieldDescriptionEl(reusedInput)?.textContent, 'Stable hint');
      assert.equal(
        reusedInput.getAttribute('aria-describedby'),
        fieldDescriptionEl(reusedInput)!.id,
      );

      const withFieldError = h(
        Field,
        { id: 'field-b', error: 'Field error' },
        h(FieldLabel, null, 'Reused field'),
        h(FieldControl, null, h(Input)),
        stableDescEl,
        h(FieldError),
      );
      stableView.rerender(useStrict ? h(StrictMode, null, withFieldError) : withFieldError);
      assert.equal(fieldDescriptionEl(reusedInput)?.textContent, 'Stable hint');
      assert.equal(stableView.getByRole('alert').textContent, 'Field error');
      assert.equal(
        reusedInput.getAttribute('aria-describedby'),
        `${stableView.getByRole('alert').id} ${fieldDescriptionEl(reusedInput)!.id}`,
      );

      const clearedTree = h(
        Field,
        { id: 'field-c', error: null },
        h(FieldLabel, null, 'Reused field'),
        h(FieldControl, null, h(Input)),
        h(FieldDescription, null, null),
        h(FieldError, null, null),
      );
      stableView.rerender(useStrict ? h(StrictMode, null, clearedTree) : clearedTree);
      assert.equal(fieldDescriptionEl(reusedInput)?.outerHTML ?? null, null);
      assert.equal(stableView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(reusedInput.hasAttribute('aria-invalid'), false);
      assert.equal(reusedInput.hasAttribute('aria-describedby'), false);

      // Reusing the same <Field> element across an unmount and remount after clearing
      // the cursors must not carry over feedback from the previous mount.
      const remountHint = makeOncePerUpdateCursor();
      const remountErr = makeOncePerUpdateCursor();
      remountHint.set('Mount 1 hint');
      remountErr.set('Mount 1 error');
      const reusedFieldEl = h(
        Field,
        { id: 'remount-field' },
        h(FieldLabel, null, 'Remount field'),
        h(FieldControl, null, h(Input)),
        h(FieldDescription, null, remountHint.iterable),
        h(FieldError, null, remountErr.iterable),
      );
      const wrapTree = (node: ReturnType<typeof h> | null) =>
        useStrict ? h(StrictMode, null, node) : node;

      cleanup();
      const remountView = render(wrapTree(reusedFieldEl));
      const remountedFirstInput = remountView.getByLabelText('Remount field');
      assert.equal(fieldDescriptionEl(remountedFirstInput)?.textContent, 'Mount 1 hint');
      assert.equal(remountView.getByRole('alert').textContent, 'Mount 1 error');

      remountView.rerender(wrapTree(null));
      remountHint.set(null);
      remountErr.set(null);
      remountView.rerender(wrapTree(reusedFieldEl));
      const remountInput = remountView.getByLabelText('Remount field');
      assert.equal(fieldDescriptionEl(remountInput)?.outerHTML ?? null, null);
      assert.equal(remountView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(remountInput.hasAttribute('aria-invalid'), false);
      assert.equal(remountInput.hasAttribute('aria-describedby'), false);

      // A suspended render replaced synchronously in the same turn with fresh Field props
      // and cleared cursors must not replay discarded feedback.
      cleanup();
      const pendingPromise = new Promise<void>(() => {});
      const Suspender = (): never => {
        throw pendingPromise;
      };
      const suspHint = makeOncePerUpdateCursor();
      const suspErr = makeOncePerUpdateCursor();
      suspHint.set('Suspended hint');
      suspErr.set('Suspended error');
      const suspView = render(
        wrapTree(
          h(
            Suspense,
            { fallback: h('div', null, 'Loading') },
            h(
              Field,
              { id: 'susp-field' },
              h(FieldLabel, null, 'Susp field'),
              h(FieldControl, null, h(Input)),
              h(FieldDescription, null, suspHint.iterable),
              h(FieldError, null, suspErr.iterable),
            ),
            h(Suspender),
          ),
        ),
      );
      suspHint.set(null);
      suspErr.set(null);
      suspView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'susp-field' },
            h(FieldLabel, null, 'Susp field'),
            h(FieldControl, null, h(Input)),
            h(FieldDescription, null, suspHint.iterable),
            h(FieldError, null, suspErr.iterable),
          ),
        ),
      );
      const suspInput = suspView.getByLabelText('Susp field');
      assert.equal(fieldDescriptionEl(suspInput)?.outerHTML ?? null, null);
      assert.equal(suspView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(suspInput.hasAttribute('aria-invalid'), false);
      assert.equal(suspInput.hasAttribute('aria-describedby'), false);

      // Reusing the exact same Field element synchronously across a keyed ancestor swap
      // or after abandoning Suspense, as well as self-iterators across fresh props, must clear cleanly.
      cleanup();
      const keyedHint = makeOncePerUpdateCursor();
      const keyedErr = makeOncePerUpdateCursor();
      keyedHint.set('Keyed hint');
      keyedErr.set('Keyed error');
      const keyedFieldEl = h(
        Field,
        { id: 'ignored-keyed' },
        h(FieldLabel, null, 'Keyed field'),
        h(FieldControl, null, h(Input, { id: 'keyed-field' })),
        h(FieldDescription, null, keyedHint.iterable),
        h(FieldError, null, keyedErr.iterable),
      );
      const swapView = render(wrapTree(h('section', { key: 'old' }, keyedFieldEl)));
      const swapInputOld = swapView.getByLabelText('Keyed field');
      assert.equal(fieldDescriptionEl(swapInputOld)?.textContent, 'Keyed hint');
      assert.equal(swapView.getByRole('alert').textContent, 'Keyed error');
      keyedHint.set('Fresh keyed hint');
      keyedErr.set('Fresh keyed error');
      swapView.rerender(wrapTree(h('section', { key: 'new' }, keyedFieldEl)));
      const swapInput = swapView.getByLabelText('Keyed field');
      const freshDescEl = fieldDescriptionEl(swapInput);
      const freshAlertEl = swapView.getByRole('alert');
      assert.equal(freshDescEl?.textContent, 'Fresh keyed hint');
      assert.equal(freshAlertEl.textContent, 'Fresh keyed error');
      assert.equal(swapInput.getAttribute('aria-invalid'), 'true');
      assert.equal(
        swapInput.getAttribute('aria-describedby'),
        `${freshAlertEl.id} ${freshDescEl!.id}`,
      );

      // Late-mounted feedback revealed after Field commits must still clear or refresh on keyed remount
      // even when the replacement Field immediately mounts the reused FieldDescription element visibly.
      cleanup();
      let nextDefaultShown = false;
      let revealFeedback!: (show: boolean) => void;
      const lateHint = makeOncePerUpdateCursor();
      const lateDescEl = h(FieldDescription, null, lateHint.iterable);
      const LateDesc = () => {
        const [shown, setShown] = useState(() => nextDefaultShown);
        revealFeedback = setShown;
        return shown ? lateDescEl : null;
      };
      const lateFieldEl = h(
        Field,
        { id: 'late-field' },
        h(FieldLabel, null, 'Late field'),
        h(FieldControl, null, h(Input)),
        h(LateDesc),
      );
      const lateView = render(wrapTree(h('section', { key: 'old' }, lateFieldEl)));
      const lateInputFirst = lateView.getByLabelText('Late field');
      assert.equal(fieldDescriptionEl(lateInputFirst)?.outerHTML ?? null, null);
      lateHint.set('Late hint');
      await act(async () => {
        revealFeedback(true);
      });
      assert.equal(fieldDescriptionEl(lateInputFirst)?.textContent, 'Late hint');
      nextDefaultShown = true;
      lateHint.set(null);
      lateView.rerender(wrapTree(h('section', { key: 'new' }, lateFieldEl)));
      const lateInput = lateView.getByLabelText('Late field');
      assert.equal(fieldDescriptionEl(lateInput)?.outerHTML ?? null, null);
      assert.equal(lateInput.hasAttribute('aria-describedby'), false);
      lateHint.set('Fresh late hint');
      lateView.rerender(wrapTree(h('section', { key: 'newest' }, lateFieldEl)));
      const newestLateInput = lateView.getByLabelText('Late field');
      assert.equal(fieldDescriptionEl(newestLateInput)?.textContent, 'Fresh late hint');

      // Hiding a stable FieldDescription inside an already-mounted Field, changing the iterable,
      // and showing it again must read fresh content instead of replaying the unmounted render.
      await act(async () => {
        revealFeedback(false);
      });
      assert.equal(fieldDescriptionEl(newestLateInput)?.outerHTML ?? null, null);
      lateHint.set('Updated while mounted');
      await act(async () => {
        revealFeedback(true);
      });
      assert.equal(fieldDescriptionEl(newestLateInput)?.textContent, 'Updated while mounted');

      cleanup();
      const selfHintState = { val: 'Self hint' as string | null, done: false };
      const selfHint: Iterable<string> & Iterator<string> = {
        next(): IteratorResult<string> {
          if (selfHintState.done || selfHintState.val === null) {
            selfHintState.done = true;
            return { done: true, value: undefined };
          }
          selfHintState.done = true;
          return { done: false, value: selfHintState.val };
        },
        [Symbol.iterator]() {
          return this;
        },
      };
      const selfView = render(
        wrapTree(
          h(
            Suspense,
            { fallback: h('div', null, 'Loading') },
            h(
              Field,
              { id: 'self-susp' },
              h(FieldLabel, null, 'Self field'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, selfHint),
            ),
            h(Suspender),
          ),
        ),
      );
      selfHintState.val = null;
      selfHintState.done = true;
      selfView.rerender(
        wrapTree(
          h(
            'section',
            null,
            h(
              Field,
              { id: 'self-susp' },
              h(FieldLabel, null, 'Self field'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, selfHint),
            ),
          ),
        ),
      );
      const selfInput = selfView.getByLabelText('Self field');
      assert.equal(selfView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(selfInput.hasAttribute('aria-invalid'), false);
      assert.equal(selfInput.hasAttribute('aria-describedby'), false);

      // Conversely, resolving a suspended render preserves idempotent iterable feedback
      // and resolves Promise feedback cleanly without stale alert markup on null.
      cleanup();
      let resolveSuspend!: () => void;
      let suspendedOnce = false;
      const retryPromise = new Promise<void>((resolve) => {
        resolveSuspend = resolve;
      });
      const SuspendsOnce = (): null => {
        if (!suspendedOnce) {
          throw retryPromise;
        }
        return null;
      };
      const retryHint = new Set(['Retry hint']);
      const retryErr = new Set(['Retry error']);
      const retryView = render(
        wrapTree(
          h(
            Suspense,
            { fallback: h('div', null, 'Waiting') },
            h(
              Field,
              { id: 'retry-field' },
              h(FieldLabel, null, 'Retry field'),
              h(FieldControl, null, h(Input)),
              h(FieldDescription, null, retryHint),
              h(FieldError, null, retryErr),
            ),
            h(SuspendsOnce),
          ),
        ),
      );
      suspendedOnce = true;
      await act(async () => {
        resolveSuspend();
        await retryPromise;
      });
      const retryInput = retryView.getByLabelText('Retry field');
      const retryDesc = fieldDescriptionEl(retryInput);
      const retryAlert = retryView.getByRole('alert');
      assert.equal(retryDesc?.textContent, 'Retry hint');
      assert.equal(retryAlert.textContent, 'Retry error');
      assert.equal(retryInput.getAttribute('aria-invalid'), 'true');
      assert.equal(
        retryInput.getAttribute('aria-describedby'),
        `${retryAlert.id} ${retryDesc!.id}`,
      );

      // Promise children resolving to null must leave aria-invalid unset and render no alert;
      // resolving to a message must render the alert and wire accessibility attributes.
      cleanup();
      let resolveNullErr!: (value: string | null) => void;
      const asyncNullErr = new Promise<string | null>((resolve) => {
        resolveNullErr = resolve;
      });
      let resolveTextErr!: (value: string | null) => void;
      const asyncTextErr = new Promise<string | null>((resolve) => {
        resolveTextErr = resolve;
      });
      const asyncView = await act(async () =>
        render(
          wrapTree(
            h(
              Suspense,
              { fallback: h('div', null, 'Loading async fields') },
              h(
                Field,
                { id: 'async-null' },
                h(FieldLabel, null, 'Async null'),
                h(FieldControl, null, h(Input)),
                h(FieldError, null, asyncNullErr),
              ),
              h(
                Field,
                { id: 'async-text' },
                h(FieldLabel, null, 'Async text'),
                h(FieldControl, null, h(Input)),
                h(FieldError, null, asyncTextErr),
              ),
            ),
          ),
        ),
      );
      await act(async () => {
        resolveNullErr(null);
        resolveTextErr('Async failure');
        await asyncNullErr;
        await asyncTextErr;
      });
      const asyncNullInput = asyncView.getByLabelText('Async null');
      assert.equal(fieldErrorEl(asyncNullInput)?.outerHTML ?? null, null);
      assert.equal(asyncNullInput.hasAttribute('aria-invalid'), false);
      assert.equal(asyncNullInput.hasAttribute('aria-describedby'), false);
      const asyncTextInput = asyncView.getByLabelText('Async text');
      const asyncAlert = fieldErrorEl(asyncTextInput);
      assert.equal(asyncAlert?.textContent, 'Async failure');
      assert.equal(asyncTextInput.getAttribute('aria-invalid'), 'true');
      assert.equal(asyncTextInput.getAttribute('aria-describedby'), asyncAlert!.id);

      // Replacing an uncommitted suspended Field with a keyed replacement reusing the same JSX
      // element must clear discarded feedback when emptied and display fresh feedback when non-empty.
      cleanup();
      const suspSwapHint = makeOncePerUpdateCursor();
      const suspSwapErr = makeOncePerUpdateCursor();
      suspSwapHint.set('Discarded hint');
      suspSwapErr.set('Discarded error');
      const suspSwapFieldEl = h(
        Field,
        { id: 'susp-swap' },
        h(FieldLabel, null, 'Susp swap'),
        h(FieldControl, null, h(Input)),
        h(FieldDescription, null, suspSwapHint.iterable),
        h(FieldError, null, suspSwapErr.iterable),
      );
      const suspSwapView = render(
        wrapTree(
          h(
            Suspense,
            { key: 'old', fallback: h('div', null, 'Pending') },
            suspSwapFieldEl,
            h(Suspender),
          ),
        ),
      );
      suspSwapHint.set(null);
      suspSwapErr.set(null);
      suspSwapView.rerender(wrapTree(h('section', { key: 'empty-new' }, suspSwapFieldEl)));
      const emptySwapInput = suspSwapView.getByLabelText('Susp swap');
      assert.equal(fieldDescriptionEl(emptySwapInput)?.outerHTML ?? null, null);
      assert.equal(suspSwapView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(emptySwapInput.hasAttribute('aria-invalid'), false);
      assert.equal(emptySwapInput.hasAttribute('aria-describedby'), false);

      suspSwapHint.set('Fresh hint');
      suspSwapErr.set('Fresh error');
      suspSwapView.rerender(wrapTree(h('section', { key: 'fresh-new' }, suspSwapFieldEl)));
      assert.equal(
        fieldDescriptionEl(suspSwapView.getByLabelText('Susp swap'))?.textContent,
        'Fresh hint',
      );
      assert.equal(suspSwapView.getByRole('alert').textContent, 'Fresh error');

      // A suspended startTransition updating FieldDescription with a new generator must preserve
      // the committed cache during urgent updates AND still commit the speculative generator on retry.
      cleanup();
      let setTransitionState!: (next: {
        suspendSibling: boolean;
        hintNode: Iterable<string>;
      }) => void;
      let setUrgentId!: (next: string) => void;
      let resolveTransitionSusp!: () => void;
      let transitionSuspReady = false;
      const transitionSuspPromise = new Promise<void>((resolve) => {
        resolveTransitionSusp = resolve;
      });
      const TransitionSuspender = (): null => {
        if (!transitionSuspReady) throw transitionSuspPromise;
        return null;
      };
      const committedGen = textGenerator('Committed hint');
      const speculativeGen = textGenerator('Speculative hint');
      const UrgentControl = () => {
        const [controlId, setControlId] = useState('first');
        setUrgentId = setControlId;
        return h(FieldControl, null, h(Input, { id: controlId }));
      };
      const TransitionHarness = () => {
        const [{ suspendSibling, hintNode }, setState] = useState<{
          suspendSibling: boolean;
          hintNode: Iterable<string>;
        }>(() => ({ suspendSibling: false, hintNode: committedGen }));
        setTransitionState = setState;
        return h(
          Field,
          null,
          h(FieldLabel, null, 'Transition field'),
          h(UrgentControl),
          h(FieldDescription, null, hintNode),
          suspendSibling ? h(TransitionSuspender) : null,
        );
      };
      const transitionView = render(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Waiting') }, h(TransitionHarness))),
      );
      const firstTransitionInput = transitionView.getByLabelText('Transition field');
      const stableDescId = fieldDescriptionEl(firstTransitionInput)!.id;
      assert.equal(fieldDescriptionEl(firstTransitionInput)?.textContent, 'Committed hint');
      await act(async () => {
        startTransition(() => {
          setTransitionState({ suspendSibling: true, hintNode: speculativeGen });
        });
      });
      await act(async () => {
        setUrgentId('renamed');
      });
      const renamedInput = transitionView.getByLabelText('Transition field');
      assert.equal(renamedInput.id, 'renamed');
      assert.equal(fieldDescriptionEl(renamedInput)?.textContent, 'Committed hint');
      assert.equal(renamedInput.getAttribute('aria-describedby'), stableDescId);
      transitionSuspReady = true;
      await act(async () => {
        resolveTransitionSusp();
        await transitionSuspPromise;
      });
      assert.equal(fieldDescriptionEl(renamedInput)?.textContent, 'Speculative hint');
      assert.equal(renamedInput.getAttribute('aria-describedby'), stableDescId);

      // Composite child components inside FieldError and FieldDescription that initially return
      // null, later render text via internal state, and clear back to null must keep ARIA state synced.
      cleanup();
      let setInlineErrState!: (msg: string | null) => void;
      let setInlineHintState!: (msg: string | null) => void;
      const InlineErr = () => {
        const [msg, setMsg] = useState<string | null>(null);
        setInlineErrState = setMsg;
        return msg;
      };
      const InlineHint = () => {
        const [msg, setMsg] = useState<string | null>(null);
        setInlineHintState = setMsg;
        return msg;
      };
      const inlineView = render(
        wrapTree(
          h(
            Field,
            { id: 'inline-comp' },
            h(FieldLabel, null, 'Inline field'),
            h(FieldControl, null, h(Input)),
            h(FieldDescription, null, h(InlineHint)),
            h(FieldError, null, h(InlineErr)),
          ),
        ),
      );
      const inlineInput = inlineView.getByLabelText('Inline field');
      assert.equal(inlineView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(fieldErrorEl(inlineInput)?.outerHTML ?? null, null);
      assert.equal(fieldDescriptionEl(inlineInput)?.outerHTML ?? null, null);
      assert.equal(inlineInput.hasAttribute('aria-invalid'), false);
      assert.equal(inlineInput.hasAttribute('aria-describedby'), false);

      await act(async () => {
        setInlineHintState('Live hint');
        setInlineErrState('Live error');
      });
      const liveAlert = inlineView.getByRole('alert');
      const liveDesc = fieldDescriptionEl(inlineInput);
      assert.equal(liveAlert.textContent, 'Live error');
      assert.equal(liveDesc?.textContent, 'Live hint');
      assert.equal(inlineInput.getAttribute('aria-invalid'), 'true');
      assert.equal(inlineInput.getAttribute('aria-describedby'), `${liveAlert.id} ${liveDesc!.id}`);

      await act(async () => {
        setInlineHintState(null);
        setInlineErrState(null);
      });
      assert.equal(inlineView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(fieldErrorEl(inlineInput)?.outerHTML ?? null, null);
      assert.equal(fieldDescriptionEl(inlineInput)?.outerHTML ?? null, null);
      assert.equal(inlineInput.hasAttribute('aria-invalid'), false);
      assert.equal(inlineInput.hasAttribute('aria-describedby'), false);

      // Hidden elements (`hidden` or React Suspense hiding a previously-shown child with
      // `display: none`) must fall back to Field's error prop instead of leaving an empty alert.
      cleanup();
      let triggerChildSusp!: (suspend: boolean) => void;
      const SuspChild = ({ text }: { text: string }) => {
        const [suspending, setSuspending] = useState(false);
        triggerChildSusp = setSuspending;
        if (suspending) throw pendingPromise;
        return h('span', null, text);
      };
      const hiddenFallbackView = render(
        wrapTree(
          h(
            Field,
            { id: 'hidden-fb', error: 'Required' },
            h(FieldLabel, null, 'Hidden fallback'),
            h(FieldControl, null, h(Input)),
            h(
              FieldError,
              null,
              h(Suspense, { fallback: null }, h(SuspChild, { text: 'Inline live' })),
            ),
          ),
        ),
      );
      assert.equal(hiddenFallbackView.getByRole('alert').textContent, 'Inline live');
      await act(async () => {
        triggerChildSusp(true);
      });
      const suspAlert = hiddenFallbackView.getByRole('alert');
      assert.ok(suspAlert.textContent?.includes('Required'));
      assert.equal(
        suspAlert.querySelector('[data-slot="field-error"] > span')?.getAttribute('aria-hidden'),
        'true',
      );
      assert.equal(suspAlert.firstElementChild?.hasAttribute('hidden'), true);

      hiddenFallbackView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'hidden-fb', error: 'Required' },
            h(FieldLabel, null, 'Hidden fallback'),
            h(FieldControl, null, h(Input)),
            h(FieldError, null, h('span', { hidden: true }, 'Secret error')),
          ),
        ),
      );
      const hiddenAttrAlert = hiddenFallbackView.getByRole('alert');
      assert.ok(hiddenAttrAlert.textContent?.includes('Required'));
      assert.equal(hiddenAttrAlert.firstElementChild?.getAttribute('aria-hidden'), 'true');
      assert.equal(hiddenAttrAlert.firstElementChild?.hasAttribute('hidden'), true);

      hiddenFallbackView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'hidden-fb' },
            h(FieldLabel, null, 'Hidden fallback'),
            h(FieldControl, null, h(Input)),
            h(FieldError, null, h('span', { hidden: true }, 'Secret error')),
          ),
        ),
      );
      assert.equal(hiddenFallbackView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(
        hiddenFallbackView.getByLabelText('Hidden fallback').hasAttribute('aria-invalid'),
        false,
      );

      // CSS `hidden` class toggles and wrapped/async generator transitions must keep visibility
      // and alert wiring accurate across Suspense retries.
      let setCssHidden!: (hidden: boolean) => void;
      const CssHiddenErr = () => {
        const [isHidden, setIsHidden] = useState(false);
        setCssHidden = setIsHidden;
        return h('span', { className: isHidden ? 'hidden' : undefined }, 'CSS inline err');
      };
      hiddenFallbackView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'css-hidden', error: 'Required' },
            h(FieldLabel, null, 'CSS hidden'),
            h(FieldControl, null, h(Input)),
            h(FieldError, null, h(CssHiddenErr)),
          ),
        ),
      );
      assert.equal(hiddenFallbackView.getByRole('alert').textContent, 'CSS inline err');
      await act(async () => {
        setCssHidden(true);
      });
      const cssAlert = hiddenFallbackView.getByRole('alert');
      assert.ok(cssAlert.textContent?.includes('Required'));
      assert.equal(cssAlert.firstElementChild?.getAttribute('aria-hidden'), 'true');

      // Custom attributes (`data-visible="false"` with `[data-visible="false"]{display:none}`),
      // whitespace-only children, and cleared multi-pass Sets must also stay consistent.
      const attrStyle = document.createElement('style');
      attrStyle.textContent = '[data-visible="false"]{display:none}';
      document.head.appendChild(attrStyle);
      try {
        let setDataVisible!: (visible: boolean) => void;
        const DataAttrErr = () => {
          const [visible, setVisible] = useState(true);
          setDataVisible = setVisible;
          return h('span', { 'data-visible': visible ? 'true' : 'false' }, 'Attr err');
        };
        hiddenFallbackView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'attr-hidden', error: 'Required' },
              h(FieldLabel, null, 'Attr hidden'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, h(DataAttrErr)),
            ),
          ),
        );
        assert.equal(hiddenFallbackView.getByRole('alert').textContent, 'Attr err');
        await act(async () => {
          setDataVisible(false);
        });
        assert.ok(hiddenFallbackView.getByRole('alert').textContent?.includes('Required'));
      } finally {
        attrStyle.remove();
      }

      hiddenFallbackView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'ws-field', error: 'Required' },
            h(FieldLabel, null, 'Whitespace'),
            h(FieldControl, null, h(Input)),
            h(FieldError, null, '   '),
          ),
        ),
      );
      assert.equal(hiddenFallbackView.getByRole('alert').textContent, 'Required');
      hiddenFallbackView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'ws-field', error: 'Required' },
            h(FieldLabel, null, 'Whitespace'),
            h(FieldControl, null, h(Input)),
            h(FieldError, null, ['Hello', ' ', 'world']),
          ),
        ),
      );
      assert.equal(hiddenFallbackView.getByRole('alert').textContent, 'Hello world');

      cleanup();
      let setSetTransition!: (next: { susp: boolean; values: Iterable<string> }) => void;
      const specSet = new Set(['Speculative set err']);
      const SetHarness = () => {
        const [{ susp, values }, setState] = useState<{
          susp: boolean;
          values: Iterable<string>;
        }>(() => ({ susp: false, values: [] }));
        setSetTransition = setState;
        return h(
          Field,
          { id: 'set-aband' },
          h(FieldLabel, null, 'Set abandon'),
          h(FieldControl, null, h(Input)),
          h(FieldError, null, values),
          susp ? h(Suspender) : null,
        );
      };
      const setView = render(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Pending set') }, h(SetHarness))),
      );
      await act(async () => {
        startTransition(() => {
          setSetTransition({ susp: true, values: specSet });
        });
      });
      specSet.clear();
      await act(async () => {
        setSetTransition({ susp: false, values: specSet });
      });
      assert.equal(setView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(setView.getByLabelText('Set abandon').hasAttribute('aria-invalid'), false);

      cleanup();
      let setWrappedState!: (next: { susp: boolean; node: ReactNode }) => void;
      let resolveWrappedSusp!: () => void;
      let wrappedReady = false;
      const wrappedSuspPromise = new Promise<void>((resolve) => {
        resolveWrappedSusp = resolve;
      });
      const WrappedSuspender = (): null => {
        if (!wrappedReady) throw wrappedSuspPromise;
        return null;
      };
      let resolveGenYield!: (val: string) => void;
      const yieldedPromise = new Promise<string>((resolve) => {
        resolveGenYield = resolve;
      });
      const arrayGen = textGenerator('Array gen error');
      const fragGen = textGenerator('Fragment gen error');
      const elemGen = textGenerator('Em gen error');
      const rawWrappedGen = textGenerator('Wrapped gen');
      const wrappedGenObj = { [Symbol.iterator]: () => rawWrappedGen };
      const yieldingGen = (function* () {
        yield yieldedPromise;
      })();
      const WrappedRetryHarness = () => {
        const [{ susp, node }, setState] = useState<{
          susp: boolean;
          node: ReactNode;
        }>(() => ({ susp: false, node: 'Committed err' }));
        setWrappedState = setState;
        return h(
          Field,
          { id: 'wrapped-retry' },
          h(FieldLabel, null, 'Wrapped retry'),
          h(FieldControl, null, h(Input)),
          h(FieldError, null, node),
          susp ? h(WrappedSuspender) : null,
        );
      };
      const wrappedRetryView = render(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Busy') }, h(WrappedRetryHarness))),
      );
      assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Committed err');
      await act(async () => {
        startTransition(() => {
          setWrappedState({
            susp: true,
            node: [arrayGen, ' + ', h(Fragment, null, fragGen), ' + ', h('em', null, elemGen)],
          });
        });
      });
      wrappedReady = true;
      await act(async () => {
        resolveWrappedSusp();
        await wrappedSuspPromise;
      });
      assert.equal(
        wrappedRetryView.getByRole('alert').textContent,
        'Array gen error + Fragment gen error + Em gen error',
      );
      assert.equal(
        wrappedRetryView.getByLabelText('Wrapped retry').getAttribute('aria-invalid'),
        'true',
      );

      await act(async () => {
        setWrappedState({ susp: false, node: yieldingGen });
      });
      await act(async () => {
        resolveGenYield('Yielded async error');
        await yieldedPromise;
      });
      assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Yielded async error');

      // Wrapped { [Symbol.iterator]: () => generator } must survive a mounted Suspense retry too.
      let resolveWrapRetry!: () => void;
      let wrapRetryReady = false;
      const wrapRetryPromise = new Promise<void>((resolve) => {
        resolveWrapRetry = resolve;
      });
      const WrapSuspender = (): null => {
        if (!wrapRetryReady) throw wrapRetryPromise;
        return null;
      };
      wrappedRetryView.rerender(
        wrapTree(
          h(
            Suspense,
            { fallback: h('div', null, 'Busy wrap') },
            h(
              Field,
              { id: 'wrapped-obj-retry' },
              h(FieldLabel, null, 'Wrapped obj'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, 'Committed wrap'),
            ),
          ),
        ),
      );
      let setWrapObjState!: (next: { susp: boolean; node: ReactNode }) => void;
      const WrapObjHarness = () => {
        const [{ susp, node }, setState] = useState<{ susp: boolean; node: ReactNode }>(() => ({
          susp: false,
          node: 'Committed wrap',
        }));
        setWrapObjState = setState;
        return h(
          Field,
          { id: 'wrapped-obj-retry' },
          h(FieldLabel, null, 'Wrapped obj'),
          h(FieldControl, null, h(Input)),
          h(FieldError, null, node),
          susp ? h(WrapSuspender) : null,
        );
      };
      wrappedRetryView.rerender(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Busy wrap') }, h(WrapObjHarness))),
      );
      await act(async () => {
        startTransition(() => {
          setWrapObjState({ susp: true, node: wrappedGenObj });
        });
      });
      wrapRetryReady = true;
      await act(async () => {
        resolveWrapRetry();
        await wrapRetryPromise;
      });
      assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Wrapped gen');

      // Ancestor class changes hiding inline errors, `visibility: visible` inside `visibility: hidden`,
      // inline `display: inline` overriding `className="hidden"`, and whitespace-only `Field.error`.
      const bodyHideStyle = document.createElement('style');
      bodyHideStyle.textContent = '.hide-errs .target-inline{display:none}';
      document.head.appendChild(bodyHideStyle);
      try {
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'anc-field', error: 'Required' },
              h(FieldLabel, null, 'Ancestor field'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, h('span', { className: 'target-inline' }, 'Anc inline')),
            ),
          ),
        );
        assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Anc inline');
        await act(async () => {
          document.body.classList.add('hide-errs');
        });
        assert.ok(wrappedRetryView.getByRole('alert').textContent?.includes('Required'));
      } finally {
        document.body.classList.remove('hide-errs');
        bodyHideStyle.remove();
      }

      wrappedRetryView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'vis-override', error: 'Required' },
            h(FieldLabel, null, 'Vis override'),
            h(FieldControl, null, h(Input)),
            h(
              FieldError,
              null,
              h(
                'span',
                { style: { visibility: 'hidden' } },
                h('span', { style: { visibility: 'visible' } }, 'Visible child'),
              ),
            ),
          ),
        ),
      );
      assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Visible child');

      wrappedRetryView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'inline-override', error: 'Required' },
            h(FieldLabel, null, 'Inline override'),
            h(FieldControl, null, h(Input)),
            h(
              FieldError,
              null,
              h('span', { className: 'hidden', style: { display: 'inline' } }, 'Inline shown'),
            ),
          ),
        ),
      );
      assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Inline shown');

      wrappedRetryView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'ws-prop', error: '   ' },
            h(FieldLabel, null, 'Whitespace prop'),
            h(FieldControl, null, h(Input)),
            h(FieldError),
          ),
        ),
      );
      assert.equal(wrappedRetryView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(
        wrappedRetryView.getByLabelText('Whitespace prop').hasAttribute('aria-invalid'),
        false,
      );

      // Wrapped Array.prototype.values(), decorative aria-hidden SVGs, `.reveal .hidden`
      // overrides, and viewport resize events toggling visibility must all stay synced.
      let setArrWrapState!: (next: { susp: boolean; node: ReactNode }) => void;
      let resolveArrWrapSusp!: () => void;
      let arrWrapReady = false;
      const arrWrapPromise = new Promise<void>((resolve) => {
        resolveArrWrapSusp = resolve;
      });
      const ArrWrapSuspender = (): null => {
        if (!arrWrapReady) throw arrWrapPromise;
        return null;
      };
      const arrValuesIter = ['Wrapped array err'].values();
      const arrWrappedObj = { [Symbol.iterator]: () => arrValuesIter };
      const ArrWrapHarness = () => {
        const [{ susp, node }, setState] = useState<{ susp: boolean; node: ReactNode }>(() => ({
          susp: false,
          node: 'Committed arr',
        }));
        setArrWrapState = setState;
        return h(
          Field,
          { id: 'arr-wrap' },
          h(FieldLabel, null, 'Arr wrap'),
          h(FieldControl, null, h(Input)),
          h(FieldError, null, node),
          susp ? h(ArrWrapSuspender) : null,
        );
      };
      wrappedRetryView.rerender(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Busy arr') }, h(ArrWrapHarness))),
      );
      await act(async () => {
        startTransition(() => {
          setArrWrapState({ susp: true, node: arrWrappedObj });
        });
      });
      arrWrapReady = true;
      await act(async () => {
        resolveArrWrapSusp();
        await arrWrapPromise;
      });
      assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Wrapped array err');

      wrappedRetryView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'svg-deco', error: 'Required' },
            h(FieldLabel, null, 'Deco svg'),
            h(FieldControl, null, h(Input)),
            h(FieldError, null, h('svg', { 'aria-hidden': 'true' })),
          ),
        ),
      );
      assert.ok(wrappedRetryView.getByRole('alert').textContent?.includes('Required'));

      const revealStyle = document.createElement('style');
      revealStyle.textContent = '.hidden{display:none}.reveal .hidden{display:inline}';
      document.head.appendChild(revealStyle);
      try {
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'reveal-field', error: 'Required' },
              h(FieldLabel, null, 'Reveal field'),
              h(FieldControl, null, h(Input)),
              h(
                FieldError,
                null,
                h('span', { className: 'reveal' }, h('span', { className: 'hidden' }, 'Shown err')),
              ),
            ),
          ),
        );
        assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Shown err');
      } finally {
        revealStyle.remove();
      }

      // Simulating a responsive display change triggered on window resize re-evaluates visibility.
      let resizeHidden = true;
      const resizeStyle = document.createElement('style');
      resizeStyle.textContent = '.resize-toggle{display:none}';
      document.head.appendChild(resizeStyle);
      try {
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'resize-field', error: 'Required' },
              h(FieldLabel, null, 'Resize field'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, h('span', { className: 'resize-toggle' }, 'Desktop err')),
            ),
          ),
        );
        assert.ok(wrappedRetryView.getByRole('alert').textContent?.includes('Required'));
        resizeHidden = false;
        resizeStyle.textContent = resizeHidden
          ? '.resize-toggle{display:none}'
          : '.resize-toggle{display:inline}';
        await act(async () => {
          fireEvent(window, new dom.window.Event('resize'));
        });
        assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Desktop err');
      } finally {
        resizeStyle.remove();
      }

      // Mutating a `<style>` element in `document.head` without window resize must also
      // re-evaluate visibility and keep multiple FieldError/FieldDescription slots isolated.
      const headStyle = document.createElement('style');
      headStyle.textContent = '.head-css-feedback{display:none}';
      document.head.appendChild(headStyle);
      try {
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'css-only-field', error: 'Required' },
              h(FieldLabel, null, 'CSS only'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, h('span', { className: 'head-css-feedback' }, 'Head err')),
            ),
          ),
        );
        assert.ok(wrappedRetryView.getByRole('alert').textContent?.includes('Required'));
        await act(async () => {
          headStyle.textContent = '.head-css-feedback{display:inline}';
        });
        assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Head err');
      } finally {
        headStyle.remove();
      }

      // Single-acquisition iterable `{ [Symbol.iterator]: () => ({ next }) }` must only be
      // acquired once during normal mount so cursors that throw on re-acquisition keep working.
      let singleAcqCalls = 0;
      let singleAcqDone = false;
      const singleAcqIterable = {
        [Symbol.iterator]() {
          singleAcqCalls += 1;
          if (singleAcqCalls > 1) throw new Error('Cursor already acquired');
          return {
            next(): IteratorResult<string> {
              if (singleAcqDone) return { done: true, value: undefined };
              singleAcqDone = true;
              return { done: false, value: 'Single acq error' };
            },
          };
        },
      };
      wrappedRetryView.rerender(null);
      const singleAcqView = render(
        h(
          Field,
          { id: 'single-acq' },
          h(FieldLabel, null, 'Single acq'),
          h(FieldControl, null, h(Input)),
          h(FieldError, null, singleAcqIterable),
        ),
      );
      assert.equal(singleAcqCalls, 1);
      assert.equal(singleAcqView.getByRole('alert').textContent, 'Single acq error');
      singleAcqView.unmount();

      // Cursor whose optional `[Symbol.iterator]` throws still renders via `next()` alone, and
      // a next-only wrapped cursor survives a mounted Suspense transition retry.
      let throwingDone = false;
      const throwingSelfIter = {
        [Symbol.iterator]: () => ({
          [Symbol.iterator]() {
            throw new Error('cursor[Symbol.iterator] should not be called');
          },
          next(): IteratorResult<string> {
            if (throwingDone) return { done: true, value: undefined };
            throwingDone = true;
            return { done: false, value: 'Cursor self-iter ignored' };
          },
        }),
      };
      const throwingCursorView = render(
        h(
          Field,
          { id: 'cursor-throw' },
          h(FieldLabel, null, 'Cursor throw'),
          h(FieldControl, null, h(Input)),
          h(FieldError, null, throwingSelfIter),
        ),
      );
      assert.equal(throwingCursorView.getByRole('alert').textContent, 'Cursor self-iter ignored');
      throwingCursorView.unmount();

      let setNextOnlyState!: (next: { susp: boolean; node: ReactNode }) => void;
      let resolveNextOnly!: () => void;
      let nextOnlyReady = false;
      const nextOnlyPromise = new Promise<void>((resolve) => {
        resolveNextOnly = resolve;
      });
      const NextOnlySuspender = (): null => {
        if (!nextOnlyReady) throw nextOnlyPromise;
        return null;
      };
      let singleRetryCalls = 0;
      let singleRetryDone = false;
      const singleRetrySelfIter = {
        [Symbol.iterator]() {
          singleRetryCalls += 1;
          if (singleRetryCalls > 1)
            throw new Error('Self-iterator acquired twice on Suspense retry');
          return this;
        },
        next(): IteratorResult<string> {
          if (singleRetryDone) return { done: true, value: undefined };
          singleRetryDone = true;
          return { done: false, value: 'Self-iter Suspense error' };
        },
      };
      let bagItems: string[] = ['Bag error'];
      const repeatableBag = {
        [Symbol.iterator]() {
          let index = 0;
          return {
            next(): IteratorResult<string> {
              if (index < bagItems.length) {
                return { done: false, value: bagItems[index++]! };
              }
              return { done: true, value: undefined };
            },
          };
        },
      };
      let emptySelfCalls = 0;
      const emptySingleSelfIter = {
        [Symbol.iterator]() {
          emptySelfCalls += 1;
          if (emptySelfCalls > 1) throw new Error('Empty self-iterator acquired twice on retry');
          return this;
        },
        next(): IteratorResult<string> {
          return { done: true, value: undefined };
        },
      };
      const dupSuspenseGen = textGenerator('Dup suspense error');
      const NextOnlyHarness = () => {
        const [{ susp, node, descNode }, setState] = useState<{
          susp: boolean;
          node: ReactNode;
          descNode: ReactNode;
        }>(() => ({
          susp: false,
          node: 'Committed next-only',
          descNode: null,
        }));
        setNextOnlyState = ({ susp: nextSusp, node: nextNode }) =>
          setState({ susp: nextSusp, node: nextNode, descNode: emptySingleSelfIter });
        return h(
          Field,
          { id: 'next-only' },
          h(FieldLabel, null, 'Next only'),
          h(FieldControl, null, h(Input)),
          h(FieldDescription, null, descNode),
          h(
            FieldError,
            null,
            node,
            node === singleRetrySelfIter ? ' + ' : null,
            ...(node === singleRetrySelfIter
              ? [dupSuspenseGen, dupSuspenseGen, twoAcqSelf, twoAcqSelf]
              : []),
          ),
          susp ? h(NextOnlySuspender) : null,
        );
      };
      let twoAcqCalls = 0;
      const twoAcqSelf = {
        [Symbol.iterator]() {
          twoAcqCalls += 1;
          if (twoAcqCalls > 2) throw new Error('Repeated single-pass cursor acquired >2 times');
          return this;
        },
        next(): IteratorResult<string> {
          if (twoAcqCalls === 1 && !twoAcqEmitted) {
            twoAcqEmitted = true;
            return { done: false, value: 'Two-acq error' };
          }
          return { done: true, value: undefined };
        },
      };
      let twoAcqEmitted = false;
      wrappedRetryView.rerender(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Busy next') }, h(NextOnlyHarness))),
      );
      await act(async () => {
        startTransition(() => {
          setNextOnlyState({ susp: true, node: singleRetrySelfIter });
        });
      });
      nextOnlyReady = true;
      await act(async () => {
        resolveNextOnly();
        await nextOnlyPromise;
      });
      assert.equal(singleRetryCalls, 1);
      assert.equal(emptySelfCalls, 1);
      assert.equal(twoAcqCalls, 2);
      assert.equal(
        wrappedRetryView.getByRole('alert').textContent,
        'Self-iter Suspense error + Dup suspense errorTwo-acq error',
      );

      let resolveBagRetry!: () => void;
      let bagRetryReady = false;
      const bagRetryPromise = new Promise<void>((resolve) => {
        resolveBagRetry = resolve;
      });
      const BagSuspender = (): null => {
        if (!bagRetryReady) throw bagRetryPromise;
        return null;
      };
      let setBagState!: (next: { susp: boolean; node: ReactNode }) => void;
      const emptyComboGen = (function* () {})();
      const reusedBagErrorSlot = h(FieldError, null, emptyComboGen, repeatableBag);
      const BagHarness = () => {
        const [{ susp, node }, setState] = useState<{ susp: boolean; node: ReactNode }>(() => ({
          susp: false,
          node: 'Committed bag',
        }));
        setBagState = setState;
        return h(
          Field,
          { id: 'repeatable-bag' },
          h(FieldLabel, null, 'Repeatable bag'),
          h(FieldControl, null, h(Input)),
          node === repeatableBag ? reusedBagErrorSlot : h(FieldError, null, node),
          susp ? h(BagSuspender) : null,
        );
      };
      wrappedRetryView.rerender(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Busy bag') }, h(BagHarness))),
      );
      await act(async () => {
        startTransition(() => {
          setBagState({ susp: true, node: repeatableBag });
        });
      });
      bagItems = [];
      bagRetryReady = true;
      await act(async () => {
        resolveBagRetry();
        await bagRetryPromise;
      });
      assert.equal(wrappedRetryView.queryByRole('alert')?.outerHTML ?? null, null);
      assert.equal(
        wrappedRetryView.getByLabelText('Repeatable bag').getAttribute('aria-invalid') ?? null,
        null,
      );

      // Heterogeneous same iterable `[mixed, mixed]` where occ 0 is a plain `{ next }` cursor
      // and occ 1 is an ES Array Iterator must re-acquire occ 0 live while replaying occ 1.
      let mixedFirstValue = 'Stale occ 1';
      let mixedCall = 0;
      const mixedIterable = {
        [Symbol.iterator]() {
          const callIndex = mixedCall % 2;
          mixedCall += 1;
          if (callIndex === 0) {
            let emitted = false;
            return {
              next(): IteratorResult<string> {
                if (emitted) return { done: true, value: undefined };
                emitted = true;
                return { done: false, value: mixedFirstValue };
              },
            };
          }
          return ['Occ 2'].values();
        },
      };
      let resolveMixed!: () => void;
      let mixedReady = false;
      const mixedPromise = new Promise<void>((resolve) => {
        resolveMixed = resolve;
      });
      const MixedSuspender = (): null => {
        if (!mixedReady) throw mixedPromise;
        return null;
      };
      let setMixedState!: (next: { susp: boolean; active: boolean }) => void;
      const MixedHarness = () => {
        const [{ susp, active }, setState] = useState({ susp: false, active: false });
        setMixedState = setState;
        return h(
          Field,
          { id: 'mixed-iter' },
          h(FieldLabel, null, 'Mixed iter'),
          h(FieldControl, null, h(Input)),
          h(FieldError, null, ...(active ? [mixedIterable, ' + ', mixedIterable] : ['Idle mixed'])),
          susp ? h(MixedSuspender) : null,
        );
      };
      wrappedRetryView.rerender(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Busy mixed') }, h(MixedHarness))),
      );
      await act(async () => {
        startTransition(() => {
          setMixedState({ susp: true, active: true });
        });
      });
      mixedFirstValue = 'Updated occ 1';
      mixedReady = true;
      await act(async () => {
        resolveMixed();
        await mixedPromise;
      });
      assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Updated occ 1 + Occ 2');

      // Cross-realm (node:vm) built-in array iterator cursor stays cached across Suspense retries.
      const vmCursor = runInNewContext('["Cross-realm VM error"].values()') as Iterator<string>;
      let vmAcqCalls = 0;
      const vmWrappedIterable = {
        [Symbol.iterator]() {
          vmAcqCalls += 1;
          if (vmAcqCalls > 1) throw new Error('Cross-realm cursor acquired twice');
          return vmCursor;
        },
      };
      let resolveVmRetry!: () => void;
      let vmRetryReady = false;
      const vmRetryPromise = new Promise<void>((resolve) => {
        resolveVmRetry = resolve;
      });
      const VmSuspender = (): null => {
        if (!vmRetryReady) throw vmRetryPromise;
        return null;
      };
      let setVmState!: (next: { susp: boolean; active: boolean }) => void;
      const VmHarness = () => {
        const [{ susp, active }, setState] = useState({ susp: false, active: false });
        setVmState = setState;
        return h(
          Field,
          { id: 'vm-iter' },
          h(FieldLabel, null, 'VM iter'),
          h(FieldControl, null, h(Input)),
          h(FieldError, null, active ? vmWrappedIterable : 'Idle vm'),
          susp ? h(VmSuspender) : null,
        );
      };
      wrappedRetryView.rerender(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Busy vm') }, h(VmHarness))),
      );
      await act(async () => {
        startTransition(() => {
          setVmState({ susp: true, active: true });
        });
      });
      vmRetryReady = true;
      await act(async () => {
        resolveVmRetry();
        await vmRetryPromise;
      });
      assert.equal(vmAcqCalls, 1);
      assert.equal(wrappedRetryView.getByRole('alert').textContent, 'Cross-realm VM error');

      // Deep cross-realm Iterator subclass (>3 prototype hops) and `[Symbol.toStringTag]: 'Set'`
      // self-iterator stay cached across Suspense retry, while cross-realm Set with spoofed tag
      // re-evaluates empty when cleared mid-Suspense.
      const deepVmCursor = runInNewContext(
        '(function () { class A extends Iterator {} class B extends A {} class C extends B {} class D extends C { constructor() { super(); this._inner = ["Deep VM error"].values(); } next() { return this._inner.next(); } } return new D(); })()',
      ) as Iterator<string>;
      let deepAcq = 0;
      const deepVmIterable = {
        [Symbol.iterator]() {
          deepAcq += 1;
          if (deepAcq > 1) throw new Error('Deep VM cursor acquired twice');
          return deepVmCursor;
        },
      };
      let spoofSetCalls = 0;
      let spoofSetEmitted = false;
      const spoofedSetSelfIter = {
        [Symbol.toStringTag]: 'Set',
        [Symbol.iterator]() {
          spoofSetCalls += 1;
          if (spoofSetCalls > 1) throw new Error('Tag-spoofed self-iterator acquired twice');
          return this;
        },
        next(): IteratorResult<string> {
          if (spoofSetEmitted) return { done: true, value: undefined };
          spoofSetEmitted = true;
          return { done: false, value: 'Spoof-tag self error' };
        },
      };
      let protoSetCalls = 0;
      let protoSetEmitted = false;
      const protoSetSelfIter = Object.assign(Object.create(Set.prototype) as object, {
        [Symbol.iterator]() {
          protoSetCalls += 1;
          if (protoSetCalls > 1) throw new Error('Object.create(Set.prototype) acquired twice');
          return this;
        },
        next(): IteratorResult<string> {
          if (protoSetEmitted) return { done: true, value: undefined };
          protoSetEmitted = true;
          return { done: false, value: 'Proto-Set self error' };
        },
      });
      const vmSet = runInNewContext(
        'Object.defineProperty(new Set(["VM Set error"]), Symbol.toStringTag, { value: "CustomTag" })',
      ) as Set<string>;
      let resolveVmSetRetry!: () => void;
      let vmSetReady = false;
      const vmSetPromise = new Promise<void>((resolve) => {
        resolveVmSetRetry = resolve;
      });
      const VmSetSuspender = (): null => {
        if (!vmSetReady) throw vmSetPromise;
        return null;
      };
      let setVmSetState!: (next: { susp: boolean; active: boolean }) => void;
      const VmSetHarness = () => {
        const [{ susp, active }, setState] = useState({ susp: false, active: false });
        setVmSetState = setState;
        return h(
          'div',
          null,
          h(
            Field,
            { id: 'vm-deep-field' },
            h(FieldLabel, null, 'VM deep'),
            h(FieldControl, null, h(Input)),
            h(
              FieldError,
              null,
              ...(active
                ? [deepVmIterable, ' + ', spoofedSetSelfIter, ' + ', protoSetSelfIter]
                : ['Idle']),
            ),
          ),
          h(
            Field,
            { id: 'vm-set-field' },
            h(FieldLabel, null, 'VM set'),
            h(FieldControl, null, h(Input)),
            h(FieldError, null, active ? vmSet : 'Idle set'),
          ),
          susp ? h(VmSetSuspender) : null,
        );
      };
      wrappedRetryView.rerender(
        wrapTree(h(Suspense, { fallback: h('div', null, 'Busy deep vm') }, h(VmSetHarness))),
      );
      await act(async () => {
        startTransition(() => {
          setVmSetState({ susp: true, active: true });
        });
      });
      vmSet.clear();
      vmSetReady = true;
      await act(async () => {
        resolveVmSetRetry();
        await vmSetPromise;
      });
      assert.equal(deepAcq, 1);
      assert.equal(spoofSetCalls, 1);
      assert.equal(protoSetCalls, 1);
      assert.equal(
        fieldErrorEl(wrappedRetryView.getByLabelText('VM deep'))?.textContent,
        'Deep VM error + Spoof-tag self error + Proto-Set self error',
      );
      assert.equal(
        fieldErrorEl(wrappedRetryView.getByLabelText('VM set'))?.outerHTML ?? null,
        null,
      );

      // Sibling empty FieldError / FieldDescription slots must not wipe visible sibling registrations,
      // and block children (such as `<div>`) must switch outer tag from `<p>` to `<div>`.
      wrappedRetryView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'multi-slot' },
            h(FieldLabel, null, 'Multi slot'),
            h(FieldControl, null, h(Input)),
            h(FieldDescription, { id: 'hint-primary' }, 'Primary hint'),
            h(FieldDescription, null, null),
            h(FieldError, { id: 'specific-err' }, h('div', null, 'Specific block error')),
            h(FieldError, null, null),
          ),
        ),
      );
      const multiInput = wrappedRetryView.getByLabelText('Multi slot');
      const multiAlert = wrappedRetryView.getByRole('alert');
      assert.equal(multiAlert.tagName, 'DIV');
      assert.equal(multiAlert.textContent, 'Specific block error');
      assert.equal(multiInput.getAttribute('aria-invalid'), 'true');
      assert.equal(multiInput.getAttribute('aria-describedby'), 'specific-err hint-primary');

      // Sibling populated slots without explicit IDs receive distinct fallback IDs so every
      // error and description remains referenced, and hiding block children preserves child state.
      let dismissBlock!: () => void;
      const Dismissible = () => {
        const [dismissed, setDismissed] = useState(false);
        dismissBlock = () => setDismissed(true);
        return dismissed ? null : h('button', { type: 'button' }, 'Dismissible error');
      };
      wrappedRetryView.rerender(
        wrapTree(
          h(
            Field,
            { id: 'multi-default' },
            h(FieldLabel, null, 'Multi default'),
            h(FieldControl, null, h(Input)),
            h(FieldDescription, null, 'First hint'),
            h(FieldDescription, null, 'Second hint'),
            h(FieldError, null, h('div', null, h(Dismissible))),
            h(FieldError, null, 'Second err'),
          ),
        ),
      );
      const multiDefaultInput = wrappedRetryView.getByLabelText('Multi default');
      const multiFieldRoot = multiDefaultInput.closest('[data-slot="field"]')!;
      const multiDescs = multiFieldRoot.querySelectorAll('[data-slot="field-description"]');
      const multiErrs = multiFieldRoot.querySelectorAll('[data-slot="field-error"]');
      const multiDesc1 = multiDescs[0]!.id;
      const multiErr1 = multiErrs[0]!.id;
      assert.equal(
        multiDefaultInput.getAttribute('aria-describedby'),
        `${multiErr1} ${multiErr1}-2 ${multiDesc1} ${multiDesc1}-2`,
      );
      assert.equal(multiErrs[0]?.tagName, 'DIV');
      assert.equal(document.getElementById(`${multiErr1}-2`)?.textContent, 'Second err');
      assert.equal(document.getElementById(`${multiDesc1}-2`)?.textContent, 'Second hint');
      await act(async () => {
        dismissBlock();
      });
      assert.equal(
        wrappedRetryView.queryByRole('button', { name: 'Dismissible error' })?.outerHTML ?? null,
        null,
      );
      assert.equal(
        multiDefaultInput.getAttribute('aria-describedby'),
        `${multiErr1} ${multiDesc1} ${multiDesc1}-2`,
      );
      assert.equal(document.getElementById(multiErr1)?.textContent, 'Second err');

      // Custom iterables work without ES2022 `Object.hasOwn` (Chromium 79), duplicate generator
      // references in a single render are not replayed twice, explicit cross-slot IDs avoid
      // collisions, visible `aria-label` wrappers stay active, and custom block children keep `div`.
      const savedHasOwn = Object.hasOwn;
      Object.defineProperty(Object, 'hasOwn', { value: undefined, configurable: true });
      try {
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'name-collide' },
              h(FieldLabel, null, 'Collide'),
              h(FieldControl, null, h(Input)),
              h(FieldDescription, null, 'Base'),
              h(FieldError, null, 'Base err'),
            ),
          ),
        );
        const collideBaseErrId = wrappedRetryView.getByRole('alert').id;
        const collideBaseDescId = fieldDescriptionEl(
          wrappedRetryView.getByLabelText('Collide'),
        )!.id;
        const customGenObj = {
          *[Symbol.iterator]() {
            yield 'Chromium 79 iterable hint';
          },
        };
        const dupGen = textGenerator('Single hint');
        const BlockErrorChild = () => h('div', null, 'Custom block err');
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'name-collide' },
              h(FieldLabel, null, 'Collide'),
              h(FieldControl, null, h(Input)),
              h(FieldDescription, { id: collideBaseErrId }, customGenObj),
              h(FieldDescription, null, [dupGen, dupGen]),
              h(
                FieldError,
                null,
                h(BlockErrorChild),
                h(
                  'span',
                  { role: 'img', 'aria-label': 'Invalid date' },
                  h('svg', { 'aria-hidden': 'true' }),
                ),
              ),
            ),
          ),
        );
        const collideInput = wrappedRetryView.getByLabelText('Collide');
        assert.equal(
          document.getElementById(collideBaseErrId)?.textContent,
          'Chromium 79 iterable hint',
        );
        assert.equal(document.getElementById(collideBaseDescId)?.textContent, 'Single hint');
        const collideAlert = wrappedRetryView.getByRole('alert');
        assert.equal(collideAlert.tagName, 'DIV');
        assert.equal(collideAlert.id, `${collideBaseErrId}-2`);
        const describedByTokens = (collideInput.getAttribute('aria-describedby') ?? '').split(' ');
        assert.equal(describedByTokens[0], `${collideBaseErrId}-2`);
        assert.deepEqual([...describedByTokens].sort(), [
          collideBaseDescId,
          collideBaseErrId,
          `${collideBaseErrId}-2`,
        ]);

        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'img-role-only' },
              h(FieldLabel, null, 'Img role only'),
              h(FieldControl, null, h(Input)),
              h(
                FieldError,
                null,
                h(
                  'span',
                  { role: 'img', 'aria-label': 'Invalid date' },
                  h('svg', { 'aria-hidden': 'true' }),
                ),
              ),
            ),
          ),
        );
        assert.equal(
          wrappedRetryView.getByLabelText('Img role only').getAttribute('aria-invalid'),
          'true',
        );
        assert.ok(wrappedRetryView.getByRole('alert'));

        // Unresolved `aria-labelledby` (missing ID or target with only hidden children) must not
        // hide `Field.error`, whereas directly referenced hidden targets, `aria-label`-only targets,
        // and external `aria-labelledby` target mutations update feedback visibility accurately.
        wrappedRetryView.rerender(
          wrapTree(
            h(
              'div',
              null,
              h('span', { id: 'hidden-child-target' }, h('span', { hidden: true }, 'Hidden')),
              h(
                Field,
                { id: 'dangling-labelledby', error: 'Required' },
                h(FieldLabel, null, 'Dangling labelledby'),
                h(FieldControl, null, h(Input)),
                h(FieldError, null, h('span', { role: 'img', 'aria-labelledby': 'missing-label' })),
              ),
              h(
                Field,
                { id: 'hidden-descendant-labelledby', error: 'Fallback shown' },
                h(FieldLabel, null, 'Hidden child target'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  null,
                  h('span', { role: 'img', 'aria-labelledby': 'hidden-child-target' }),
                ),
              ),
            ),
          ),
        );
        const alerts = wrappedRetryView.getAllByRole('alert');
        assert.deepEqual(
          alerts.map((node) => node.textContent),
          ['Required', 'Fallback shown'],
        );

        const liveArena = document.createElement('div');
        const liveTarget = document.createElement('span');
        liveTarget.id = 'live-ext-target';
        liveTarget.textContent = '';
        liveArena.appendChild(liveTarget);
        document.body.appendChild(liveArena);
        try {
          wrappedRetryView.rerender(
            wrapTree(
              h(
                'div',
                { id: 'ext-label-root' },
                h(
                  'span',
                  { id: 'hidden-ref-label', hidden: true },
                  h('span', { hidden: true }, 'Valid hidden name'),
                ),
                h(
                  'div',
                  { hidden: true },
                  h(
                    'span',
                    { id: 'ancestor-hidden-target' },
                    h('span', { hidden: true }, 'Ancestor hidden name'),
                  ),
                ),
                h('span', { id: 'aria-target-only', role: 'img', 'aria-label': 'Valid ARIA name' }),
                h(
                  Field,
                  { id: 'hidden-target-field' },
                  h(FieldLabel, null, 'Hidden target field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    null,
                    h('span', { role: 'img', 'aria-labelledby': 'hidden-ref-label' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'ancestor-hidden-field' },
                  h(FieldLabel, null, 'Ancestor hidden field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    null,
                    h('span', { role: 'img', 'aria-labelledby': 'ancestor-hidden-target' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'aria-target-field' },
                  h(FieldLabel, null, 'ARIA target field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    null,
                    h('span', { role: 'img', 'aria-labelledby': 'aria-target-only' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'live-ext-field', error: 'Initial fallback' },
                  h(FieldLabel, null, 'Live ext field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    null,
                    h('span', {
                      role: 'img',
                      'aria-labelledby': 'live-ext-target late-ext-target',
                    }),
                  ),
                ),
              ),
            ),
          );
          assert.equal(
            wrappedRetryView.getByLabelText('Hidden target field').getAttribute('aria-invalid'),
            'true',
          );
          assert.equal(
            wrappedRetryView.getByLabelText('Ancestor hidden field').getAttribute('aria-invalid'),
            'true',
          );
          assert.equal(
            wrappedRetryView.getByLabelText('ARIA target field').getAttribute('aria-invalid'),
            'true',
          );
          assert.equal(
            fieldErrorEl(wrappedRetryView.getByLabelText('Live ext field'))?.textContent,
            'Initial fallback',
          );
          await act(async () => {
            liveTarget.textContent = 'Live external name';
          });
          assert.equal(
            fieldErrorEl(wrappedRetryView.getByLabelText('Live ext field'))?.textContent,
            '',
          );
          await act(async () => {
            liveTarget.remove();
          });
          assert.equal(
            fieldErrorEl(wrappedRetryView.getByLabelText('Live ext field'))?.textContent,
            'Initial fallback',
          );
          await act(async () => {
            const section = document.createElement('section');
            section.id = 'late-ext-section';
            const lateTarget = document.createElement('span');
            lateTarget.id = 'late-ext-target';
            lateTarget.textContent = 'Late inserted name';
            section.appendChild(lateTarget);
            liveArena.appendChild(section);
          });
          assert.equal(
            fieldErrorEl(wrappedRetryView.getByLabelText('Live ext field'))?.textContent,
            '',
          );
          await act(async () => {
            document.getElementById('late-ext-section')!.remove();
          });
          assert.equal(
            fieldErrorEl(wrappedRetryView.getByLabelText('Live ext field'))?.textContent,
            'Initial fallback',
          );
        } finally {
          liveArena.remove();
        }

        // CSS `visibility: visible` overriding ancestor inline `visibility: hidden` keeps hidden
        // descendants excluded so `Field.error` fallback stays active.
        const visOverrideStyle = document.createElement('style');
        visOverrideStyle.textContent = '.target-show{visibility:visible}';
        document.head.appendChild(visOverrideStyle);
        const moveArena = document.createElement('div');
        const moveSrc = document.createElement('section');
        const moveDst = document.createElement('section');
        const moveTarget = document.createElement('span');
        moveTarget.id = 'move-target';
        moveTarget.textContent = 'Moved target name';
        moveSrc.appendChild(moveTarget);
        moveArena.append(moveSrc, moveDst);
        document.body.appendChild(moveArena);
        try {
          wrappedRetryView.rerender(
            wrapTree(
              h(
                'div',
                { id: 'ext-move-root' },
                h(
                  'div',
                  { style: { visibility: 'hidden' } },
                  h(
                    'span',
                    { id: 'css-visible-target', className: 'target-show' },
                    h('span', { hidden: true }, 'Hidden inside visible CSS override'),
                  ),
                ),
                h(
                  Field,
                  { id: 'css-visible-field', error: 'CSS override fallback' },
                  h(FieldLabel, null, 'CSS visible field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    null,
                    h('span', { role: 'img', 'aria-labelledby': 'css-visible-target' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'move-ext-field', error: 'Move fallback' },
                  h(FieldLabel, null, 'Move ext field'),
                  h(FieldControl, null, h(Input)),
                  h(FieldError, null, h('span', { role: 'img', 'aria-labelledby': 'move-target' })),
                ),
                h(
                  Field,
                  { id: 'self-slot-hidden-field', error: 'Self-slot fallback' },
                  h(FieldLabel, null, 'Self slot hidden field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    null,
                    h('span', { id: 'self-slot-lbl' }, h('span', { hidden: true }, 'Hidden')),
                    h('span', { role: 'img', 'aria-labelledby': 'self-slot-lbl' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'self-ref-slot-field', error: 'Self-ref fallback' },
                  h(FieldLabel, null, 'Self ref slot field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'self-ref-slot-error' },
                    h('span', { role: 'img', 'aria-labelledby': 'self-ref-slot-error' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'mutual-slot-field', error: 'Mutual fallback' },
                  h(FieldLabel, null, 'Mutual slot field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'mutual-slot-a', ['data-slot' as string]: 'custom-error' } as Record<
                      string,
                      unknown
                    >,
                    h('span', { role: 'img', 'aria-labelledby': 'mutual-slot-b' }),
                  ),
                  h(
                    FieldError,
                    { id: 'mutual-slot-b', ['data-slot' as string]: 'custom-error' } as Record<
                      string,
                      unknown
                    >,
                    h('span', { role: 'img', 'aria-labelledby': 'mutual-slot-a' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'independent-desc-field' },
                  h(FieldLabel, null, 'Independent desc field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldDescription,
                    { id: 'independent-desc' },
                    h('span', { role: 'img', 'aria-labelledby': 'mutual-slot-a' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'recip-desc-field' },
                  h(FieldLabel, null, 'Recip desc field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldDescription,
                    { id: 'recip-desc-slot' },
                    h('span', { role: 'img', 'aria-labelledby': 'recip-err-slot' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'recip-err-field', error: 'Recip fallback' },
                  h(FieldLabel, null, 'Recip err field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'recip-err-slot' },
                    h('span', {
                      hidden: true,
                      role: 'img',
                      'aria-labelledby': 'recip-desc-slot',
                    }),
                  ),
                ),
                h(
                  Field,
                  { id: 'recip-vis-desc-field' },
                  h(FieldLabel, null, 'Recip vis desc field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldDescription,
                    { id: 'recip-vis-desc-slot' },
                    h('span', { role: 'img', 'aria-labelledby': 'recip-vis-err-slot' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'recip-vis-err-field', error: 'Recip visible fallback' },
                  h(FieldLabel, null, 'Recip vis err field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'recip-vis-err-slot' },
                    h('span', {
                      role: 'img',
                      'aria-labelledby': 'recip-vis-desc-slot',
                    }),
                  ),
                ),
                h(
                  Field,
                  { id: 'probe-2desc-field' },
                  h(FieldLabel, null, 'Probe 2desc field'),
                  h(FieldControl, null, h(Input)),
                  h(FieldDescription, null, 'First hint'),
                  h(
                    FieldDescription,
                    { id: 'probe-2desc-slot-2' },
                    h('span', { role: 'img', 'aria-labelledby': 'probe-2desc-err-slot' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'probe-2desc-err-field', error: 'Probe 2desc fallback' },
                  h(FieldLabel, null, 'Probe 2desc err field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'probe-2desc-err-slot' },
                    h('span', {
                      role: 'img',
                      'aria-labelledby': 'probe-2desc-slot-2',
                    }),
                  ),
                ),
                h(
                  Field,
                  { id: 'recip-css-inv-field' },
                  h(FieldLabel, null, 'Recip CSS inv field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldDescription,
                    { id: 'recip-css-inv-slot' },
                    h('span', { role: 'img', 'aria-labelledby': 'recip-css-inv-err-slot' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'recip-css-inv-err-field', error: 'Recip CSS inv fallback' },
                  h(FieldLabel, null, 'Recip CSS inv err field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'recip-css-inv-err-slot' },
                    h('span', {
                      style: { visibility: 'hidden' },
                      role: 'img',
                      'aria-labelledby': 'recip-css-inv-slot',
                    }),
                  ),
                ),
              ),
            ),
          );
          assert.equal(
            fieldErrorEl(wrappedRetryView.getByLabelText('CSS visible field'))?.textContent,
            'CSS override fallback',
          );
          assert.ok(
            fieldErrorEl(
              wrappedRetryView.getByLabelText('Self slot hidden field'),
            )?.textContent?.endsWith('Self-slot fallback'),
          );
          assert.equal(
            document.getElementById('self-ref-slot-error')?.textContent,
            'Self-ref fallback',
          );
          assert.equal(document.getElementById('mutual-slot-a')?.textContent, 'Mutual fallback');
          assert.equal(document.getElementById('mutual-slot-b')?.textContent, 'Mutual fallback');
          assert.equal(
            wrappedRetryView
              .getByLabelText('Independent desc field')
              .getAttribute('aria-describedby'),
            'independent-desc',
          );
          assert.equal(
            wrappedRetryView.getByLabelText('Recip desc field').getAttribute('aria-describedby'),
            'recip-desc-slot',
          );
          assert.equal(
            wrappedRetryView
              .getByLabelText('Recip vis desc field')
              .getAttribute('aria-describedby') ?? null,
            null,
          );
          assert.equal(
            document.getElementById('recip-vis-err-slot')?.textContent,
            'Recip visible fallback',
          );
          const probe2DescFirstId = fieldDescriptionEl(
            wrappedRetryView.getByLabelText('Probe 2desc field'),
          )!.id;
          assert.equal(
            wrappedRetryView.getByLabelText('Probe 2desc field').getAttribute('aria-describedby'),
            probe2DescFirstId,
          );
          assert.equal(
            document.getElementById('probe-2desc-err-slot')?.textContent,
            'Probe 2desc fallback',
          );
          assert.equal(
            wrappedRetryView.getByLabelText('Recip CSS inv field').getAttribute('aria-describedby'),
            'recip-css-inv-slot',
          );
          const moveErrEl = fieldErrorEl(wrappedRetryView.getByLabelText('Move ext field'))!;
          assert.equal(moveErrEl.textContent, '');
          await act(async () => {
            const movedSection = document.createElement('section');
            movedSection.id = 'move-dst-section';
            movedSection.appendChild(moveTarget);
            moveDst.appendChild(movedSection);
          });
          assert.equal(moveErrEl.textContent, '');
          await act(async () => {
            document.getElementById('move-dst-section')!.remove();
          });
          assert.equal(moveErrEl.textContent, 'Move fallback');
        } finally {
          moveArena.remove();
          visOverrideStyle.remove();
        }

        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'dup-target-err-field', error: 'Dup target fallback' },
              h(FieldLabel, null, 'Dup target err field'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, 'Seed err 1'),
              h(FieldError, null, 'Seed err 2'),
            ),
          ),
        );
        const dupFieldInput = wrappedRetryView.getByLabelText('Dup target err field');
        const dupErrIds = (dupFieldInput.getAttribute('aria-describedby') ?? '').split(' ');
        assert.equal(dupErrIds.length, 2);
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'dup-target-err-field', error: 'Dup target fallback' },
              h(FieldLabel, null, 'Dup target err field'),
              h(FieldControl, null, h(Input)),
              h(FieldError, null, h('span', { role: 'img', 'aria-labelledby': dupErrIds[1] })),
              h(FieldError, null, h('span', { role: 'img', 'aria-labelledby': dupErrIds[1] })),
            ),
          ),
        );
        assert.equal(
          wrappedRetryView.getByLabelText('Dup target err field').getAttribute('aria-describedby'),
          `${dupErrIds[0]} ${dupErrIds[1]}`,
        );
        assert.equal(document.getElementById(dupErrIds[1]!)?.textContent, 'Dup target fallback');

        // Moving an inline error reference between two keyed slots must not trigger an
        // anti-phase description ID ping-pong loop when descriptions lose and regain IDs.
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'osc-swap', error: 'fallback' },
              h(FieldLabel, null, 'Osc swap'),
              h(FieldControl, null, h(Input)),
              h(FieldDescription, { key: 'd1' }, 'Seed desc 1'),
              h(FieldDescription, { key: 'd2' }, 'Seed desc 2'),
              h(FieldError, { key: 'e1' }, 'Seed err 1'),
              h(FieldError, { key: 'e2' }, 'Seed err 2'),
            ),
          ),
        );
        const oscInput = wrappedRetryView.getByLabelText('Osc swap');
        const [oscErr1Id, oscErr2Id, oscDesc1Id] = (
          oscInput.getAttribute('aria-describedby') ?? ''
        ).split(' ');
        const buildOscProbe = (errors: [string, string]) =>
          wrapTree(
            h(
              Field,
              { id: 'osc-swap', error: 'fallback' },
              h(FieldLabel, null, 'Osc swap'),
              h(FieldControl, null, h(Input)),
              h(
                FieldDescription,
                { key: 'd1' },
                h('span', { role: 'img', 'aria-labelledby': oscErr2Id }),
              ),
              h(
                FieldDescription,
                { key: 'd2' },
                h('span', { role: 'img', 'aria-labelledby': oscErr2Id }),
              ),
              h(
                FieldError,
                { key: 'e1' },
                errors[0] ? h('span', { role: 'img', 'aria-labelledby': errors[0] }) : '',
              ),
              h(
                FieldError,
                { key: 'e2' },
                errors[1] ? h('span', { role: 'img', 'aria-labelledby': errors[1] }) : '',
              ),
            ),
          );
        wrappedRetryView.rerender(buildOscProbe([oscDesc1Id!, '']));
        wrappedRetryView.rerender(buildOscProbe(['', oscDesc1Id!]));
        assert.equal(
          wrappedRetryView.getByLabelText('Osc swap').getAttribute('aria-describedby'),
          `${oscErr1Id} ${oscErr2Id}`,
        );

        // Removing an explicit FieldDescription id must not suppress valid feedback when the
        // error slot still references the old id before re-rendering.
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'rm-desc-id', error: 'Fallback rm-id' },
              h(FieldLabel, null, 'Rm desc id'),
              h(FieldControl, null, h(Input)),
              h(FieldDescription, null, 'Seed desc'),
              h(FieldError, null, 'Seed err'),
            ),
          ),
        );
        const rmDescInput = wrappedRetryView.getByLabelText('Rm desc id');
        const [rmErrId, rmDescDefaultId] = (
          rmDescInput.getAttribute('aria-describedby') ?? ''
        ).split(' ');
        const rmErr2Id = `${rmErrId}-2`;
        const renderRmIdProbe = (explicitDescId: string | undefined, descContent: ReactNode) =>
          wrapTree(
            h(
              Field,
              { id: 'rm-desc-id', error: 'Fallback rm-id' },
              h(FieldLabel, null, 'Rm desc id'),
              h(FieldControl, null, h(Input)),
              h(FieldDescription, explicitDescId ? { id: explicitDescId } : null, descContent),
              h(FieldError, null, h('span', { role: 'img', 'aria-labelledby': rmErr2Id })),
            ),
          );
        wrappedRetryView.rerender(renderRmIdProbe(rmErr2Id, 'Initial explicit hint'));
        wrappedRetryView.rerender(
          renderRmIdProbe(undefined, h('span', { role: 'img', 'aria-labelledby': rmErrId })),
        );
        assert.equal(
          wrappedRetryView.getByLabelText('Rm desc id').getAttribute('aria-describedby'),
          `${rmErrId} ${rmDescDefaultId}`,
        );

        // Caller-supplied description ID matching the error slot's fallback ID must not crash
        // when the description's inline label references that colliding ID.
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'claim-slot', error: 'Fallback' },
              h(FieldLabel, null, 'Claim slot'),
              h(FieldControl, null, h(Input)),
              h(FieldError),
            ),
          ),
        );
        const claimErrId = wrappedRetryView.getByRole('alert').id;
        wrappedRetryView.rerender(
          wrapTree(
            h(
              Field,
              { id: 'claim-slot', error: 'Fallback' },
              h(FieldLabel, null, 'Claim slot'),
              h(FieldControl, null, h(Input)),
              h(FieldError),
              h(
                FieldDescription,
                { id: claimErrId },
                h('span', { role: 'img', 'aria-labelledby': claimErrId }),
              ),
            ),
          ),
        );
        assert.equal(
          wrappedRetryView.getByLabelText('Claim slot').getAttribute('aria-describedby'),
          claimErrId,
        );
        assert.equal(document.getElementById(claimErrId)?.textContent, 'Fallback');

        // Icon-only feedback labeled directly via HTML `title` stays active, while decorative
        // presentation images (`role="presentation" alt=""`) and external `title`-only targets keep fallback.
        wrappedRetryView.rerender(
          wrapTree(
            h(
              'div',
              null,
              h('span', { id: 'title-ref-lbl', role: 'img', title: 'Ref title label' }),
              h(
                Field,
                { id: 'title-icon-field', error: 'Title ext fallback' },
                h(FieldLabel, null, 'Title icon field'),
                h(FieldControl, null, h(Input)),
                h(FieldError, null, h('span', { role: 'img', title: 'Invalid format' })),
              ),
              h(
                Field,
                { id: 'title-decor-field', error: 'Decorative fallback' },
                h(FieldLabel, null, 'Title decor field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'title-decor-err' },
                  h('img', { role: 'presentation', alt: '', title: 'Tooltip' }),
                ),
              ),
              h(
                Field,
                { id: 'title-ext-field', error: 'External title fallback' },
                h(FieldLabel, null, 'Title ext field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'title-ext-err' },
                  h('span', { role: 'img', 'aria-labelledby': 'title-ref-lbl' }),
                ),
              ),
            ),
          ),
        );
        const titleIconInput = wrappedRetryView.getByLabelText('Title icon field');
        const titleIconErr = fieldErrorEl(titleIconInput);
        assert.equal(titleIconInput.getAttribute('aria-invalid'), 'true');
        assert.equal(titleIconInput.getAttribute('aria-describedby'), titleIconErr!.id);
        assert.equal(titleIconErr?.textContent, '');
        assert.equal(
          document.getElementById('title-decor-err')?.textContent,
          'Decorative fallback',
        );
        assert.equal(
          document.getElementById('title-ext-err')?.textContent,
          'External title fallback',
        );

        // Effective role resolution (`role="presentation none"`), whitespace-only `alt=" "`,
        // nested/hidden SVG `<title>` descendants, and external SVG refs preserve fallback,
        // while a direct child SVG `<title>` suppresses it.
        wrappedRetryView.rerender(
          wrapTree(
            h(
              'div',
              null,
              h(
                'svg',
                { id: 'ext-hidden-svg', role: 'img' },
                h('g', { 'aria-hidden': 'true' }, h('title', null, 'Hidden')),
                h(
                  'g',
                  {
                    id: 'warning-svg-group',
                    role: 'graphics-object',
                    style: { display: 'none' },
                  },
                  h('title', null, 'Invalid date'),
                ),
              ),
              h(
                Field,
                { id: 'role-list-field', error: 'Role list fallback' },
                h(FieldLabel, null, 'Role list field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'role-list-err' },
                  h('span', { role: 'presentation none', title: 'Tooltip' }),
                ),
              ),
              h(
                Field,
                { id: 'ws-alt-field', error: 'Whitespace alt fallback' },
                h(FieldLabel, null, 'Whitespace alt field'),
                h(FieldControl, null, h(Input)),
                h(FieldError, { id: 'ws-alt-err' }, h('img', { alt: '   ', title: 'Tooltip' })),
              ),
              h(
                Field,
                { id: 'hidden-svg-field', error: 'Hidden svg fallback' },
                h(FieldLabel, null, 'Hidden svg field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'hidden-svg-err' },
                  h(
                    'svg',
                    { role: 'img' },
                    h('g', { 'aria-hidden': 'true' }, h('title', null, 'Hidden')),
                  ),
                ),
              ),
              h(
                Field,
                { id: 'ext-hidden-svg-field', error: 'Ext hidden svg fallback' },
                h(FieldLabel, null, 'Ext hidden svg field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'ext-hidden-svg-err' },
                  h('span', { role: 'img', 'aria-labelledby': 'ext-hidden-svg' }),
                ),
              ),
              h(
                Field,
                { id: 'direct-svg-field', error: 'Direct svg fallback' },
                h(FieldLabel, null, 'Direct svg field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'direct-svg-err' },
                  h('svg', { role: 'img' }, h('title', null, 'Direct warning')),
                ),
              ),
              h(
                Field,
                { id: 'ref-svg-group-field', error: 'Group ref fallback' },
                h(FieldLabel, null, 'Ref svg group field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'ref-svg-group-err' },
                  h('span', { role: 'img', 'aria-labelledby': 'warning-svg-group' }),
                ),
              ),
              h(
                'div',
                { id: 'cv-ref-block', style: { contentVisibility: 'hidden' } as CSSProperties },
                'Skipped ref text',
              ),
              h(
                Field,
                { id: 'cv-hidden-field', error: 'Content visibility fallback' },
                h(FieldLabel, null, 'Content visibility field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'cv-hidden-err' },
                  h(
                    'div',
                    { style: { contentVisibility: 'hidden' } as CSSProperties },
                    'Collapsed error',
                  ),
                ),
              ),
              h(
                Field,
                { id: 'cv-inline-span-field', error: 'Inline span fallback' },
                h(FieldLabel, null, 'CV inline span field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'cv-inline-span-err' },
                  h(
                    'span',
                    { style: { contentVisibility: 'hidden' } as CSSProperties },
                    'Inline span error',
                  ),
                ),
              ),
              h(
                Field,
                { id: 'cv-own-label-field', error: 'Own label fallback' },
                h(FieldLabel, null, 'CV own label field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'cv-own-label-err' },
                  h(
                    'div',
                    {
                      style: { contentVisibility: 'hidden' } as CSSProperties,
                      'aria-label': 'Retained own label',
                    },
                    'Skipped child',
                  ),
                ),
              ),
              h(
                Field,
                { id: 'cv-ref-field', error: 'Content visibility ref fallback' },
                h(FieldLabel, null, 'CV ref field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'cv-ref-err' },
                  h('span', { role: 'img', 'aria-labelledby': 'cv-ref-block' }),
                ),
              ),
              h(
                Field,
                { id: 'visible-nested-svg-field', error: 'Visible nested svg fallback' },
                h(FieldLabel, null, 'Visible nested svg field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'visible-nested-svg-err' },
                  h('svg', { role: 'img' }, h('g', null, h('title', null, 'Visible nested'))),
                ),
              ),
              h(
                Field,
                { id: 'details-field', error: 'Details fallback' },
                h(FieldLabel, null, 'Details field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'details-err' },
                  h(
                    'details',
                    { id: 'err-details' },
                    h('summary', null, h('span', { 'aria-hidden': 'true' }, '*')),
                    'Closed body error',
                  ),
                ),
              ),
              h(
                Field,
                { id: 'graphics-role-field', error: 'Graphics role fallback' },
                h(FieldLabel, null, 'Graphics role field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'graphics-role-err' },
                  h('span', { role: 'graphics-symbol none', title: 'Graphics warning' }),
                ),
              ),
            ),
          ),
        );
        const getFallbackSiblingText = (id: string): string | null =>
          document.getElementById(id)?.querySelector('[data-field-inline]')?.nextSibling
            ?.textContent ?? null;

        assert.equal(
          wrappedRetryView.getByLabelText('Role list field').getAttribute('aria-describedby'),
          'role-list-err',
        );
        assert.equal(getFallbackSiblingText('role-list-err'), 'Role list fallback');
        assert.equal(
          wrappedRetryView.getByLabelText('Whitespace alt field').getAttribute('aria-describedby'),
          'ws-alt-err',
        );
        assert.equal(getFallbackSiblingText('ws-alt-err'), 'Whitespace alt fallback');
        assert.equal(
          wrappedRetryView.getByLabelText('Hidden svg field').getAttribute('aria-describedby'),
          'hidden-svg-err',
        );
        assert.equal(getFallbackSiblingText('hidden-svg-err'), 'Hidden svg fallback');
        assert.equal(
          wrappedRetryView.getByLabelText('Ext hidden svg field').getAttribute('aria-describedby'),
          'ext-hidden-svg-err',
        );
        assert.equal(getFallbackSiblingText('ext-hidden-svg-err'), 'Ext hidden svg fallback');
        assert.equal(
          wrappedRetryView.getByLabelText('Direct svg field').getAttribute('aria-describedby'),
          'direct-svg-err',
        );
        assert.equal(getFallbackSiblingText('direct-svg-err'), null);
        assert.equal(document.getElementById('direct-svg-err')?.textContent, 'Direct warning');
        assert.equal(
          wrappedRetryView.getByLabelText('Ref svg group field').getAttribute('aria-describedby'),
          'ref-svg-group-err',
        );
        assert.equal(getFallbackSiblingText('ref-svg-group-err'), null);
        assert.equal(
          wrappedRetryView
            .getByLabelText('Content visibility field')
            .getAttribute('aria-describedby'),
          'cv-hidden-err',
        );
        assert.equal(getFallbackSiblingText('cv-hidden-err'), 'Content visibility fallback');
        assert.equal(
          wrappedRetryView.getByLabelText('CV inline span field').getAttribute('aria-describedby'),
          'cv-inline-span-err',
        );
        assert.equal(getFallbackSiblingText('cv-inline-span-err'), null);
        assert.equal(
          wrappedRetryView.getByLabelText('CV own label field').getAttribute('aria-describedby'),
          'cv-own-label-err',
        );
        assert.equal(getFallbackSiblingText('cv-own-label-err'), null);
        assert.equal(
          wrappedRetryView.getByLabelText('CV ref field').getAttribute('aria-describedby'),
          'cv-ref-err',
        );
        assert.equal(getFallbackSiblingText('cv-ref-err'), 'Content visibility ref fallback');
        assert.equal(
          wrappedRetryView
            .getByLabelText('Visible nested svg field')
            .getAttribute('aria-describedby'),
          'visible-nested-svg-err',
        );
        assert.equal(
          getFallbackSiblingText('visible-nested-svg-err'),
          'Visible nested svg fallback',
        );
        assert.equal(
          wrappedRetryView.getByLabelText('Details field').getAttribute('aria-describedby'),
          'details-err',
        );
        assert.equal(getFallbackSiblingText('details-err'), 'Details fallback');
        await act(async () => {
          const detailsEl = document.getElementById('err-details') as HTMLDetailsElement;
          detailsEl.setAttribute('open', '');
        });
        assert.equal(getFallbackSiblingText('details-err'), null);
        assert.equal(
          wrappedRetryView.getByLabelText('Graphics role field').getAttribute('aria-describedby'),
          'graphics-role-err',
        );
        assert.equal(getFallbackSiblingText('graphics-role-err'), null);

        // `content-visibility: visible !important`, `display: block !important`, `visibility: hidden !important`,
        // inline/contents `aria-labelledby` with `content-visibility: hidden`, legacy engines, and portals
        // match resolved browser rendering and keep feedback wired accurately.
        const savedCss = (globalThis as { CSS?: unknown }).CSS;
        const savedCvGetComputedStyle = globalThis.getComputedStyle;
        const portalHost = document.createElement('div');
        document.body.appendChild(portalHost);
        Object.defineProperty(globalThis, 'getComputedStyle', {
          configurable: true,
          value: (elt: Element, pseudoElt?: string | null) => {
            const base = savedCvGetComputedStyle(elt, pseudoElt);
            if (elt.classList.contains('cv-visible-override')) {
              return new Proxy(base, {
                get(target, prop) {
                  if (prop === 'getPropertyValue') {
                    return (name: string) =>
                      name === 'content-visibility' ? 'visible' : target.getPropertyValue(name);
                  }
                  const v = Reflect.get(target, prop);
                  return typeof v === 'function' ? v.bind(target) : v;
                },
              });
            }
            if (elt.classList.contains('author-hidden')) {
              return new Proxy(base, {
                get(target, prop) {
                  if (prop === 'visibility') return 'hidden';
                  const v = Reflect.get(target, prop);
                  return typeof v === 'function' ? v.bind(target) : v;
                },
              });
            }
            if (elt.classList.contains('author-displayed')) {
              return new Proxy(base, {
                get(target, prop) {
                  if (prop === 'display') return 'block';
                  const v = Reflect.get(target, prop);
                  return typeof v === 'function' ? v.bind(target) : v;
                },
              });
            }
            if (elt.classList.contains('checked-driven-err')) {
              const toggle = document.getElementById('checked-driver') as HTMLInputElement | null;
              return new Proxy(base, {
                get(target, prop) {
                  if (prop === 'display') return toggle?.checked ? 'block' : 'none';
                  const v = Reflect.get(target, prop);
                  return typeof v === 'function' ? v.bind(target) : v;
                },
              });
            }
            if (elt.classList.contains('validity-driven-err')) {
              const input = document.getElementById('validity-driver') as HTMLInputElement | null;
              return new Proxy(base, {
                get(target, prop) {
                  if (prop === 'display') return input?.validity.valid === false ? 'block' : 'none';
                  const v = Reflect.get(target, prop);
                  return typeof v === 'function' ? v.bind(target) : v;
                },
              });
            }
            if (elt.classList.contains('susp-validity-msg')) {
              const input = document.getElementById(
                'susp-validity-driver',
              ) as HTMLInputElement | null;
              return new Proxy(base, {
                get(target, prop) {
                  if (prop === 'display')
                    return input?.validity.valid === false ? 'inline' : 'none';
                  const v = Reflect.get(target, prop);
                  return typeof v === 'function' ? v.bind(target) : v;
                },
              });
            }
            if (elt.classList.contains('sibling-mut-msg')) {
              const input = document.getElementById(
                'sibling-mut-driver',
              ) as HTMLInputElement | null;
              return new Proxy(base, {
                get(target, prop) {
                  if (prop === 'display')
                    return input?.classList.contains('bad') ? 'inline' : 'none';
                  const v = Reflect.get(target, prop);
                  return typeof v === 'function' ? v.bind(target) : v;
                },
              });
            }
            return base;
          },
        });
        try {
          wrappedRetryView.rerender(
            wrapTree(
              h(
                'div',
                null,
                h(
                  'span',
                  {
                    id: 'cv-inline-ref-target',
                    style: { contentVisibility: 'hidden' } as CSSProperties,
                  },
                  'Inline ref label',
                ),
                h(
                  'div',
                  {
                    id: 'cv-contents-ref-target',
                    style: { display: 'contents', contentVisibility: 'hidden' } as CSSProperties,
                  },
                  'Contents ref label',
                ),
                h(
                  Field,
                  { id: 'cv-override-field', error: 'CV override fallback' },
                  h(FieldLabel, null, 'CV override field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'cv-override-err' },
                    h(
                      'div',
                      {
                        className: 'cv-visible-override',
                        style: { contentVisibility: 'hidden' } as CSSProperties,
                      },
                      'Visible override',
                    ),
                  ),
                ),
                h(
                  Field,
                  { id: 'only-inline-cv-field' },
                  h(FieldLabel, null, 'Only inline CV ref field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'only-inline-cv-err' },
                    h('span', { role: 'img', 'aria-labelledby': 'cv-inline-ref-target' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'only-contents-cv-field' },
                  h(FieldLabel, null, 'Only contents CV ref field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'only-contents-cv-err' },
                    h('span', { role: 'img', 'aria-labelledby': 'cv-contents-ref-target' }),
                  ),
                ),
                h(
                  Field,
                  { id: 'portal-only-field', error: 'Portal fallback' },
                  h(FieldLabel, null, 'Portal only field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'portal-only-err' },
                    createPortal(
                      h('span', { id: 'portaled-child' }, 'Portaled detail'),
                      portalHost,
                    ),
                  ),
                ),
                h(
                  Field,
                  { id: 'resolved-hidden-field', error: 'Resolved hidden fallback' },
                  h(FieldLabel, null, 'Resolved hidden field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'resolved-hidden-err' },
                    h(
                      'span',
                      { className: 'author-hidden', style: { visibility: 'visible' } },
                      'Hidden by CSS',
                    ),
                  ),
                ),
                h(
                  Field,
                  { id: 'resolved-block-field', error: 'Resolved block fallback' },
                  h(FieldLabel, null, 'Resolved block field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'resolved-block-err' },
                    h(
                      'span',
                      { className: 'author-displayed', hidden: true, style: { display: 'none' } },
                      'Visible by CSS',
                    ),
                  ),
                ),
                h('input', { id: 'checked-driver', type: 'checkbox' }),
                h(
                  Field,
                  { id: 'checked-driven-field' },
                  h(FieldLabel, null, 'Checked driven field'),
                  h(FieldControl, null, h(Input)),
                  h(
                    FieldError,
                    { id: 'checked-driven-err' },
                    h('span', { className: 'checked-driven-err' }, 'Revealed when checked'),
                  ),
                ),
                h(() => {
                  const [, setTick] = useState(0);
                  return h(
                    Field,
                    null,
                    h(FieldLabel, null, 'Validity driven field'),
                    h(
                      FieldControl,
                      null,
                      h(Input, {
                        id: 'validity-driver',
                        onInput: (e) => {
                          const target = e.currentTarget;
                          // Synchronous commit mid-input must not cancel FieldError's post-dispatch
                          // timer before `setCustomValidity()` executes on a bubbling event.
                          flushSync(() => setTick((t) => t + 1));
                          target.setCustomValidity(target.value === 'bad' ? 'Bad value' : '');
                        },
                      }),
                    ),
                    h(
                      FieldError,
                      { id: 'validity-driven-err' },
                      h('span', { className: 'validity-driven-err' }, 'CSS invalid error'),
                    ),
                  );
                }),
              ),
            ),
          );
          assert.equal(getFallbackSiblingText('cv-override-err'), null);
          assert.equal(
            wrappedRetryView
              .getByLabelText('Only inline CV ref field')
              .getAttribute('aria-invalid'),
            'true',
          );
          assert.equal(
            wrappedRetryView
              .getByLabelText('Only inline CV ref field')
              .getAttribute('aria-describedby'),
            'only-inline-cv-err',
          );
          assert.equal(
            wrappedRetryView
              .getByLabelText('Only contents CV ref field')
              .getAttribute('aria-invalid'),
            'true',
          );
          assert.equal(
            wrappedRetryView
              .getByLabelText('Only contents CV ref field')
              .getAttribute('aria-describedby'),
            'only-contents-cv-err',
          );
          assert.equal(
            wrappedRetryView.getByLabelText('Portal only field').getAttribute('aria-describedby'),
            'portal-only-err',
          );
          assert.equal(getFallbackSiblingText('portal-only-err'), 'Portal fallback');
          assert.equal(portalHost.querySelector('#portaled-child')?.textContent, 'Portaled detail');
          assert.equal(getFallbackSiblingText('resolved-hidden-err'), 'Resolved hidden fallback');
          assert.equal(getFallbackSiblingText('resolved-block-err'), null);
          const checkedDrivenInput = wrappedRetryView.getByLabelText('Checked driven field');
          const driverCheckbox = document.getElementById('checked-driver') as HTMLInputElement;
          assert.equal(checkedDrivenInput.getAttribute('aria-invalid'), null);
          assert.equal(checkedDrivenInput.getAttribute('aria-describedby'), null);
          act(() => {
            driverCheckbox.checked = true;
            fireEvent.change(driverCheckbox);
          });
          assert.equal(checkedDrivenInput.getAttribute('aria-invalid'), 'true');
          assert.equal(checkedDrivenInput.getAttribute('aria-describedby'), 'checked-driven-err');
          act(() => {
            driverCheckbox.checked = false;
            fireEvent.change(driverCheckbox);
          });
          assert.equal(checkedDrivenInput.getAttribute('aria-invalid'), null);
          assert.equal(checkedDrivenInput.getAttribute('aria-describedby'), null);

          const validityInput = wrappedRetryView.getByLabelText(
            'Validity driven field',
          ) as HTMLInputElement;
          assert.equal(validityInput.getAttribute('aria-invalid'), null);
          assert.equal(validityInput.getAttribute('aria-describedby'), null);
          await act(async () => {
            validityInput.value = 'bad';
            validityInput.dispatchEvent(new window.Event('input', { bubbles: true }));
            await new Promise((resolve) => setTimeout(resolve, 0));
          });
          assert.equal(validityInput.getAttribute('aria-invalid'), 'true');
          assert.equal(validityInput.getAttribute('aria-describedby'), 'validity-driven-err');
          await act(async () => {
            validityInput.value = 'ok';
            validityInput.dispatchEvent(new window.Event('input', { bubbles: true }));
            await new Promise((resolve) => setTimeout(resolve, 0));
          });
          assert.equal(validityInput.getAttribute('aria-invalid'), null);
          assert.equal(validityInput.getAttribute('aria-describedby'), null);

          // An uncommitted Suspense transition reassigning a slot ID or clearing FieldError children
          // must not pollute committed recentSelfIdsRef, overwrite measurement state, or lose the
          // held post-dispatch timer; direct sibling class mutations and presentational vs ordinary
          // `<img alt>` checks must also stay accurate.
          const stuckPending = new Promise<void>(() => {});
          let pendingRenderCount = 0;
          const PendingValiditySuspender = ({ hide }: { hide: boolean }) => {
            if (hide) {
              pendingRenderCount++;
              throw stuckPending;
            }
            return null;
          };
          const SiblingAndPendingHarness = () => {
            const [hide, setHide] = useState(false);
            return h(
              'div',
              null,
              h(
                Suspense,
                { fallback: h('div', null, 'Pending transition') },
                h(
                  Field,
                  null,
                  h(FieldLabel, null, 'Susp validity field'),
                  h(
                    FieldControl,
                    null,
                    h(Input, {
                      id: 'susp-validity-driver',
                      onInput: (e) => {
                        startTransition(() => setHide(true));
                        e.currentTarget.setCustomValidity('Bad');
                      },
                    }),
                  ),
                  h(FieldDescription, { id: 'susp-committed-desc' }, 'Committed description'),
                  h(
                    FieldError,
                    { id: 'susp-validity-err' },
                    hide ? null : h('span', { className: 'susp-validity-msg' }, 'Transition error'),
                  ),
                ),
                h(
                  Field,
                  null,
                  h(FieldLabel, null, 'Same slot spec ID field'),
                  h(FieldControl, null, h(Input, { id: 'susp-same-slot-driver' })),
                  h(
                    FieldError,
                    { id: hide ? 'susp-committed-desc' : 'susp-same-slot-err' },
                    h('span', {
                      id: 'susp-same-slot-icon',
                      role: 'img',
                      'aria-labelledby': 'missing-susp-ref',
                    }),
                  ),
                ),
                h(PendingValiditySuspender, { hide }),
              ),
              h(
                Field,
                null,
                h(FieldLabel, null, 'Sibling mut field'),
                h(FieldControl, null, h(Input, { id: 'sibling-mut-driver' })),
                h(
                  FieldError,
                  { id: 'sibling-mut-err' },
                  h('span', { className: 'sibling-mut-msg' }, 'Sibling class error'),
                ),
              ),
              h(
                Field,
                { error: 'Presentational alt fallback' },
                h(FieldLabel, null, 'Pres alt field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'pres-alt-err' },
                  h('img', { role: 'presentation', alt: 'Decorative alt' }),
                ),
              ),
              h(
                Field,
                { error: 'Ordinary alt fallback' },
                h(FieldLabel, null, 'Ord alt field'),
                h(FieldControl, null, h(Input)),
                h(FieldError, { id: 'ord-alt-err' }, h('img', { alt: 'Valid image alt' })),
              ),
            );
          };
          wrappedRetryView.rerender(wrapTree(h(SiblingAndPendingHarness)));
          const suspValidityInput = wrappedRetryView.getByLabelText(
            'Susp validity field',
          ) as HTMLInputElement;
          const sameSlotInput = wrappedRetryView.getByLabelText(
            'Same slot spec ID field',
          ) as HTMLInputElement;
          const siblingMutInput = wrappedRetryView.getByLabelText(
            'Sibling mut field',
          ) as HTMLInputElement;
          assert.equal(suspValidityInput.getAttribute('aria-describedby'), 'susp-committed-desc');
          assert.equal(sameSlotInput.getAttribute('aria-describedby'), null);
          assert.equal(siblingMutInput.getAttribute('aria-describedby'), null);
          assert.equal(getFallbackSiblingText('pres-alt-err'), 'Presentational alt fallback');
          assert.equal(getFallbackSiblingText('ord-alt-err'), null);

          const originalSetTimeout = globalThis.setTimeout;
          const originalClearTimeout = globalThis.clearTimeout;
          const delayedTimers = new Map<number, () => void>();
          let nextFakeTimerId = 1;
          await act(async () => {
            globalThis.setTimeout = ((
              cb: (...args: unknown[]) => void,
              delay?: number,
              ...args: unknown[]
            ) => {
              if (delay === 0) {
                const fakeId = nextFakeTimerId++;
                delayedTimers.set(fakeId, () => cb(...args));
                return fakeId as unknown as ReturnType<typeof setTimeout>;
              }
              return originalSetTimeout(cb, delay, ...args);
            }) as typeof setTimeout;
            globalThis.clearTimeout = ((id?: ReturnType<typeof setTimeout>) => {
              const numId = id as unknown as number;
              if (delayedTimers.has(numId)) {
                delayedTimers.delete(numId);
                return;
              }
              originalClearTimeout(id);
            }) as typeof clearTimeout;
            try {
              suspValidityInput.value = 'x';
              suspValidityInput.dispatchEvent(new window.Event('input', { bubbles: true }));
            } finally {
              globalThis.setTimeout = originalSetTimeout;
              globalThis.clearTimeout = originalClearTimeout;
            }
          });
          assert.ok(pendingRenderCount >= 1, 'expected pending Suspense transition to suspend');
          assert.equal(suspValidityInput.getAttribute('aria-invalid'), null);
          assert.equal(suspValidityInput.getAttribute('aria-describedby'), 'susp-committed-desc');
          await act(async () => {
            for (const [id, fn] of Array.from(delayedTimers.entries())) {
              delayedTimers.delete(id);
              fn();
            }
          });
          assert.equal(suspValidityInput.getAttribute('aria-invalid'), 'true');
          assert.equal(
            suspValidityInput.getAttribute('aria-describedby'),
            'susp-validity-err susp-committed-desc',
          );
          await act(async () => {
            document
              .getElementById('susp-same-slot-icon')
              ?.setAttribute('aria-labelledby', 'susp-committed-desc');
          });
          assert.equal(sameSlotInput.getAttribute('aria-invalid'), 'true');
          assert.equal(sameSlotInput.getAttribute('aria-describedby'), 'susp-same-slot-err');
          await act(async () => {
            siblingMutInput.classList.add('bad');
          });
          assert.equal(siblingMutInput.getAttribute('aria-invalid'), 'true');
          assert.equal(siblingMutInput.getAttribute('aria-describedby'), 'sibling-mut-err');

          Object.defineProperty(globalThis, 'CSS', {
            configurable: true,
            value: { supports: () => false },
          });
          wrappedRetryView.rerender(
            wrapTree(
              h(
                Field,
                { id: 'cv-legacy-field', error: 'CV legacy fallback' },
                h(FieldLabel, null, 'CV legacy field'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'cv-legacy-err' },
                  h(
                    'div',
                    { style: { contentVisibility: 'hidden' } as CSSProperties },
                    'Legacy visible error',
                  ),
                ),
              ),
            ),
          );
          assert.equal(getFallbackSiblingText('cv-legacy-err'), null);
        } finally {
          portalHost.remove();
          Object.defineProperty(globalThis, 'CSS', { configurable: true, value: savedCss });
          Object.defineProperty(globalThis, 'getComputedStyle', {
            configurable: true,
            value: savedCvGetComputedStyle,
          });
        }

        // Delayed stylesheet loads remeasure computed display without leaving listeners attached after unmount.
        const sheetLink = document.createElement('link');
        sheetLink.setAttribute('rel', 'stylesheet');
        document.head.appendChild(sheetLink);
        let sheetApplied = false;
        const savedGetComputedStyle = globalThis.getComputedStyle;
        Object.defineProperty(globalThis, 'getComputedStyle', {
          configurable: true,
          value: (elt: Element, pseudoElt?: string | null) => {
            const base = savedGetComputedStyle(elt, pseudoElt);
            if (sheetApplied && elt.classList.contains('lazy-hide')) {
              return new Proxy(base, {
                get(target, prop) {
                  if (prop === 'display') return 'none';
                  const v = Reflect.get(target, prop);
                  return typeof v === 'function' ? v.bind(target) : v;
                },
              });
            }
            return base;
          },
        });
        const origAddListener = document.addEventListener.bind(document);
        const origRemoveListener = document.removeEventListener.bind(document);
        const activeLoadListeners = new Set<EventListenerOrEventListenerObject>();
        document.addEventListener = ((
          type: string,
          listener: EventListenerOrEventListenerObject,
          options?: boolean | AddEventListenerOptions,
        ) => {
          const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
          if (type === 'load' && capture) activeLoadListeners.add(listener);
          origAddListener(type, listener, options);
        }) as typeof document.addEventListener;
        document.removeEventListener = ((
          type: string,
          listener: EventListenerOrEventListenerObject,
          options?: boolean | EventListenerOptions,
        ) => {
          const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
          if (type === 'load' && capture) activeLoadListeners.delete(listener);
          origRemoveListener(type, listener, options);
        }) as typeof document.removeEventListener;
        try {
          wrappedRetryView.rerender(
            wrapTree(
              h(
                Field,
                { id: 'lazy-sheet-field', error: 'Delayed sheet fallback' },
                h(FieldLabel, null, 'Lazy sheet'),
                h(FieldControl, null, h(Input)),
                h(
                  FieldError,
                  { id: 'lazy-sheet-err' },
                  h('span', { className: 'lazy-hide' }, 'Inline rule error'),
                ),
              ),
            ),
          );
          assert.equal(getFallbackSiblingText('lazy-sheet-err'), null);
          assert.equal(document.getElementById('lazy-sheet-err')?.textContent, 'Inline rule error');
          assert.ok(activeLoadListeners.size > 0);
          sheetApplied = true;
          act(() => {
            sheetLink.dispatchEvent(new window.Event('load'));
          });
          assert.equal(
            wrappedRetryView.getByLabelText('Lazy sheet').getAttribute('aria-describedby'),
            'lazy-sheet-err',
          );
          assert.equal(getFallbackSiblingText('lazy-sheet-err'), 'Delayed sheet fallback');
          wrappedRetryView.unmount();
          assert.equal(activeLoadListeners.size, 0);
        } finally {
          document.addEventListener = origAddListener;
          document.removeEventListener = origRemoveListener;
          wrappedRetryView.unmount();
          sheetLink.remove();
          Object.defineProperty(globalThis, 'getComputedStyle', {
            configurable: true,
            value: savedGetComputedStyle,
          });
        }
      } finally {
        Object.defineProperty(Object, 'hasOwn', { value: savedHasOwn, configurable: true });
      }
    }
  });

  it('keeps keyboard focus outline on invalid inputs and binds focus rings to --color-ring', () => {
    const { getByLabelText, getByPlaceholderText, getByRole } = render(
      h(
        'div',
        null,
        h(
          Field,
          { error: 'Required' },
          h(FieldLabel, null, 'Name'),
          h(FieldControl, null, h(Input)),
          h(FieldError),
        ),
        h(Textarea, { placeholder: 'Notes' }),
        h(
          Select,
          null,
          h(
            SelectTrigger,
            { 'aria-label': 'Ring select' },
            h(SelectValue, { placeholder: 'Pick' }),
          ),
          h(SelectContent, null, h(SelectItem, { value: 'a' }, 'A')),
        ),
      ),
    );
    const input = getByLabelText('Name');
    const textarea = getByPlaceholderText('Notes');
    const trigger = getByRole('combobox', { name: 'Ring select' });
    for (const control of [input, textarea, trigger]) {
      assert.equal(control.className.includes('focus:outline-none'), false);
      assert.equal(control.className.includes('var(--color-accent-soft)'), false);
      assert.ok(control.className.includes('focus:border-ring'));
      assert.ok(control.className.includes('focus-visible:outline-ring'));
    }
    assert.ok(input.className.includes('font-medium'));
    assert.equal(getByRole('alert').textContent, 'Required');
  });

  it('wires PasswordInput inner input and toggles visibility with localized label', () => {
    const ref = createRef<HTMLInputElement>();
    const { getByLabelText, getByRole } = render(
      h(
        LocaleProvider,
        null,
        h(
          Field,
          { error: 'Too short' },
          h(FieldLabel, null, 'Password'),
          h(FieldControl, null, h(PasswordInput, { ref })),
          h(FieldError),
        ),
      ),
    );

    const input = getByLabelText('Password') as HTMLInputElement;
    assert.ok(ref.current === input, 'expected ref to match PasswordInput inner input');
    assert.equal(input.type, 'password');
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.match(input.getAttribute('aria-describedby') ?? '', /-error$/);

    const toggle = getByRole('button', { name: 'Show the password' });
    assert.ok(toggle.className.includes('size-8'));
    fireEvent.click(toggle);
    assert.equal(input.type, 'text');
    assert.ok(getByRole('button', { name: 'Hide the password' }));
  });

  it('wires SelectTrigger combobox with id, aria-invalid, and aria-describedby', () => {
    const { getByRole } = render(
      h(
        Field,
        { id: 'role-field', error: 'Select a role' },
        h(FieldLabel, null, 'Role'),
        h(
          Select,
          null,
          h(
            FieldControl,
            null,
            h(SelectTrigger, null, h(SelectValue, { placeholder: 'Pick one' })),
          ),
          h(SelectContent, null, h(SelectItem, { value: 'viewer' }, 'Viewer')),
        ),
        h(FieldError),
      ),
    );

    const combobox = getByRole('combobox', { name: 'Role' });
    const roleErr = getByRole('alert');
    assert.equal(combobox.id, 'role-field');
    assert.equal(combobox.getAttribute('aria-invalid'), 'true');
    assert.match(roleErr.id, /-error$/);
    assert.equal(combobox.getAttribute('aria-describedby'), roleErr.id);
    assert.equal(combobox.className.includes('focus:outline-none'), false);
  });
});

describe('UIS Tier 1 Select sentinel, reset, and keyboard behavior', () => {
  it('supports sentinel all-option mapping, controlled-empty reset via value={null}, multiple options, and keyboard navigation', async () => {
    let selected: string | null = 'a1';
    const nextTick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
    const { getByRole, getAllByRole, queryByRole, rerender } = render(
      h(
        Select,
        {
          value: selected,
          onValueChange: (next) => {
            selected = next === '__all__' ? null : next;
          },
        },
        h(
          SelectTrigger,
          { 'aria-label': 'Album filter' },
          h(SelectValue, { placeholder: 'Add album' }),
        ),
        h(
          SelectContent,
          null,
          h(SelectItem, { value: '__all__' }, 'All albums'),
          h(SelectItem, { value: 'a1' }, 'Summer'),
          h(SelectItem, { value: 'a2' }, 'Winter'),
        ),
      ),
    );

    const trigger = getByRole('combobox', { name: 'Album filter' });
    assert.match(trigger.textContent ?? '', /Summer/);

    fireEvent.click(trigger);
    const listbox = getByRole('listbox');
    const viewport = listbox.querySelector('[data-radix-select-viewport]') ?? listbox;
    assert.equal(viewport.className.includes('h-[var(--radix-select-trigger-height)]'), false);
    assert.equal(getAllByRole('option').length, 3);

    // Escape closes the listbox and restores focus to the trigger.
    fireEvent.keyDown(listbox, { key: 'Escape' });
    assert.equal(queryByRole('listbox')?.outerHTML ?? null, null);
    assert.ok(document.activeElement === trigger, 'expected Escape to restore focus to trigger');

    // Reopen via keyboard ArrowDown, move focus with ArrowUp/ArrowDown, and select via Enter.
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    await nextTick();
    getByRole('listbox');
    const allOption = getByRole('option', { name: 'All albums' });
    const summerOption = getByRole('option', { name: 'Summer' });
    const winterOption = getByRole('option', { name: 'Winter' });
    const selectedCheck = summerOption.querySelector('svg');
    assert.ok(selectedCheck, 'expected selected option indicator svg');
    const indicatorClass = selectedCheck.getAttribute('class') ?? '';
    assert.ok(indicatorClass.includes('text-popover-foreground'));
    assert.equal(indicatorClass.includes('text-ring'), false);
    assert.equal(allOption.className.includes('outline-none'), false);
    assert.ok(allOption.className.includes('focus-visible:outline-ring'));
    assert.ok(allOption.className.includes('focus:outline-ring'));
    assert.ok(allOption.className.includes('focus:shadow-[inset_0_0_0_4px_var(--color-card)]'));
    assert.ok(allOption.className.includes('[&:focus:not(:focus-visible)]:shadow-none'));
    assert.ok(allOption.className.includes('focus:-outline-offset-3'));
    assert.ok(allOption.className.includes('focus-visible:-outline-offset-3'));
    assert.ok(
      document.activeElement === summerOption,
      `expected initial focus on Summer, got ${document.activeElement?.textContent}`,
    );

    fireEvent.keyDown(summerOption, { key: 'ArrowDown' });
    await nextTick();
    assert.ok(
      document.activeElement === winterOption,
      `expected ArrowDown to move focus to Winter, got ${document.activeElement?.textContent}`,
    );

    fireEvent.keyDown(winterOption, { key: 'ArrowUp' });
    await nextTick();
    assert.ok(
      document.activeElement === summerOption,
      `expected ArrowUp to move focus to Summer, got ${document.activeElement?.textContent}`,
    );

    fireEvent.keyDown(summerOption, { key: 'ArrowUp' });
    await nextTick();
    assert.ok(
      document.activeElement === allOption,
      `expected ArrowUp to move focus to All albums, got ${document.activeElement?.textContent}`,
    );

    fireEvent.keyDown(allOption, { key: 'Enter' });
    assert.equal(selected, null);
    assert.equal(queryByRole('listbox')?.outerHTML ?? null, null);

    // Passing `value={null}` resets the Radix Select back to its placeholder.
    rerender(
      h(
        Select,
        {
          value: null,
          onValueChange: () => {},
        },
        h(
          SelectTrigger,
          { 'aria-label': 'Album filter' },
          h(SelectValue, { placeholder: 'Add album' }),
        ),
        h(
          SelectContent,
          null,
          h(SelectItem, { value: '__all__' }, 'All albums'),
          h(SelectItem, { value: 'a1' }, 'Summer'),
          h(SelectItem, { value: 'a2' }, 'Winter'),
        ),
      ),
    );
    assert.match(getByRole('combobox', { name: 'Album filter' }).textContent ?? '', /Add album/);
  });
});

describe('UIS Tier 1 display and toggle primitives', () => {
  it('renders Checkbox, Switch, Card, Badge, Separator, and Skeleton cleanly', () => {
    let checked = false;
    let switched = false;
    const { getByRole, container } = render(
      h(
        Card,
        null,
        h(
          CardHeader,
          null,
          h(CardTitle, null, 'Storage'),
          h(CardDescription, null, 'Connected backends'),
          h(CardAction, null, h(Badge, { variant: 'success' }, 'Connected')),
        ),
        h(
          CardContent,
          null,
          h(Checkbox, {
            'aria-label': 'Recursive',
            checked,
            onCheckedChange: (v) => {
              checked = Boolean(v);
            },
          }),
          h(Separator),
          h(Switch, {
            'aria-label': 'Prewarm',
            checked: switched,
            onCheckedChange: (v) => {
              switched = v;
            },
          }),
          h(Skeleton, { className: 'h-4 w-24' }),
        ),
        h(CardFooter, null, h(Button, { size: 'sm' }, 'Done')),
      ),
    );

    const cb = getByRole('checkbox', { name: 'Recursive' });
    assert.ok(cb.className.includes('rounded-sm'));
    assert.equal(cb.className.includes('rounded-[5px]'), false);
    fireEvent.click(cb);
    assert.equal(checked, true);

    const { getByRole: getIndeterminateRole } = render(
      h(Checkbox, { 'aria-label': 'Mixed', checked: 'indeterminate' }),
    );
    const mixedCb = getIndeterminateRole('checkbox', { name: 'Mixed' });
    assert.equal(mixedCb.getAttribute('aria-checked'), 'mixed');
    assert.ok(mixedCb.className.includes('data-[state=indeterminate]:bg-primary'));
    assert.ok(mixedCb.querySelector('[data-icon="minus"]'));
    assert.ok(mixedCb.querySelector('[data-icon="check"]'));

    const sw = getByRole('switch', { name: 'Prewarm' });
    const thumb = sw.querySelector('span');
    assert.ok(thumb?.className.includes('bg-foreground'));
    assert.equal(thumb?.className.includes('bg-white'), false);
    assert.ok(thumb?.className.includes('data-[state=checked]:bg-primary-foreground'));
    fireEvent.click(sw);
    assert.equal(switched, true);

    // Also verify SelectContent ignores runtime `asChild` spreads cleanly without throwing.
    const { getByRole: getSpreadRole } = render(
      h(
        Select,
        { open: true },
        h(
          SelectTrigger,
          { 'aria-label': 'Spread select' },
          h(SelectValue, { placeholder: 'Pick' }),
        ),
        h(
          SelectContent,
          { ...({ asChild: true } as Record<string, unknown>) },
          h(SelectItem, { value: 'one' }, 'One'),
        ),
      ),
    );
    assert.ok(getSpreadRole('option', { name: 'One' }));
    assert.ok(container.querySelector('[data-slot="separator"]'));
    assert.ok(container.querySelector('[data-slot="skeleton"]'));
  });

  it('never hardcodes zinc-* or light:* overrides or CSS-var slash opacity modifiers in ui/next', () => {
    const files = readdirSync(NEXT_UI_DIR).filter((name) => /\.(ts|tsx)$/.test(name));
    assert.ok(files.length >= 13);
    for (const file of files) {
      const source = readFileSync(join(NEXT_UI_DIR, file), 'utf8');
      assert.doesNotMatch(source, /\bzinc-\d+/, `${file} must not hardcode zinc-*`);
      assert.doesNotMatch(source, /\blight:/, `${file} must not hardcode light:*`);
      assert.doesNotMatch(
        source,
        /\b(?:bg|text|border|ring|outline|from|to|via)-(?:primary|destructive|secondary|muted|accent|background|foreground|card|popover|border|input|ring)\/\d+/,
        `${file} must not use slash-opacity modifiers on semantic CSS-var colours`,
      );
    }
  });
});

function resolveCssValue(element: Element, rawValue: string): string {
  let current = rawValue.trim();
  for (let i = 0; i < 6; i++) {
    const match = /^var\((--[\w-]+)\)$/.exec(current);
    if (!match) return current;
    const propName = match[1]!;
    let found = '';
    let node: Element | null = element;
    while (node) {
      const candidate = getComputedStyle(node).getPropertyValue(propName).trim();
      if (candidate) {
        found = candidate;
        break;
      }
      node = node.parentElement;
    }
    current = found;
  }
  return current;
}

describe('IdentitySection-style nested accent and theme overrides', () => {
  it('recomputes --color-primary*, --color-accent-soft, and --color-ring inside nested preview using compiled lowered CSS', async () => {
    const rawCss = readFileSync(join(WEB, 'src/styles.css'), 'utf8').replace(
      /@import '@fontsource[^;]+;/g,
      '',
    );
    const compiler = await compileTailwind(rawCss, {
      loadStylesheet: async (id, base) => {
        const filePath =
          id === 'tailwindcss'
            ? join(WEB, 'node_modules/tailwindcss/index.css')
            : resolve(base || WEB, id);
        return {
          path: filePath,
          base: dirname(filePath),
          content: readFileSync(filePath, 'utf8'),
        };
      },
    });
    const compiled = compiler.build([
      'bg-primary',
      'text-primary-foreground',
      'focus:shadow-[0_0_0_2px_var(--color-accent-soft)]',
      'text-base',
      'md:text-sm',
      'text-xl',
      'outline',
      'outline-2',
      'outline-offset-2',
      'outline-accent',
      'shadow-popover',
      'shadow-dialog',
      'md:shadow-popover',
      'md:shadow-none',
      'ring-2',
    ]);
    const lowered = lowerForLegacyEngines(compiled);
    assert.deepEqual(findUnloweredDeclarations(lowered), []);

    // Verify `@theme inline` expanded brand utilities directly to `--color-accent*`,
    // mobile base input sizing stays behind `.text-xl`, `:focus:where(:not(:focus-visible))`
    // stays at (0, 1, 0) before `.outline` / `.outline-accent` so utility outlines survive,
    // and shadow utilities defer to theme-scoped `--elevation-*` via `--tw-shadow`.
    assert.match(lowered, /\.bg-primary\{background-color:var\(--color-accent\)\}/);
    assert.match(lowered, /\.text-primary-foreground\{color:var\(--color-accent-primary-ink\)\}/);
    assert.ok(lowered.includes('var(--color-accent-soft)'));
    assert.ok(
      lowered.indexOf('input,textarea,select{font-size:var(--text-base)}') <
        lowered.indexOf('.text-xl{'),
    );
    const resetMatch =
      /:focus:where\(:not\(:focus-visible\)\)\{outline-offset:0;outline:none\}/.exec(lowered);
    assert.ok(
      resetMatch && resetMatch.index < lowered.indexOf('.outline{'),
      'expected (0, 1, 0) focus pointer reset before `.outline` utilities',
    );
    assert.doesNotMatch(lowered, /(?:^|\}):not\(:focus-visible\)\{outline-offset:0;outline:none\}/);
    assert.match(
      lowered,
      /\.shadow-popover\{[^}]*--tw-shadow:var\(--elevation-popover\)[^}]*var\(--tw-ring-shadow\),\s*var\(--tw-shadow\)/,
    );
    assert.match(
      lowered,
      /\.shadow-dialog\{[^}]*--tw-shadow:var\(--elevation-dialog\)[^}]*var\(--tw-ring-shadow\),\s*var\(--tw-shadow\)/,
    );
    assert.match(lowered, /\.md\\:shadow-popover\{[^}]*--tw-shadow:var\(--elevation-popover\)/);
    assert.ok(lowered.indexOf('.shadow-popover{') < lowered.indexOf('.md\\:shadow-none{'));

    const ringDarkRule = /\.theme-dark\{[^}]*\}/.exec(lowered)?.[0];
    const ringLightRule = /\.theme-light\{[^}]*\}/.exec(lowered)?.[0];
    const bgPrimaryRule = /\.bg-primary\{[^}]*\}/.exec(lowered)?.[0];
    const textPrimaryFgRule = /\.text-primary-foreground\{[^}]*\}/.exec(lowered)?.[0];
    const shadowPopoverRules = lowered.match(/\.shadow-popover\{[^}]*\}/g) ?? [];
    assert.ok(
      ringDarkRule &&
        ringLightRule &&
        bgPrimaryRule &&
        textPrimaryFgRule &&
        shadowPopoverRules.length > 0,
    );

    const styleEl = document.createElement('style');
    styleEl.textContent = [
      ringDarkRule,
      ringLightRule,
      bgPrimaryRule,
      textPrimaryFgRule,
      ...shadowPopoverRules,
    ].join('');
    document.head.appendChild(styleEl);

    try {
      const outerPalette = {
        ...paletteProperties(derivePalette('#eb2020')),
        ...uisPaletteProperties(deriveUisPalette('#eb2020')),
      } as CSSProperties;
      // `#121215` triggers `--color-accent-ring-dark` fallback (`#e8e8ee`) while keeping
      // `--color-accent-ring-light` (`#121215`) and `--color-accent-primary-ink` (`#ffffff`).
      const previewPalette = {
        ...paletteProperties(derivePalette('#121215')),
        ...uisPaletteProperties(deriveUisPalette('#121215')),
      } as CSSProperties;

      const { getByTestId, getByLabelText, getByRole } = render(
        h(
          'div',
          { 'data-testid': 'outer', className: 'theme-light', style: outerPalette },
          h(
            'div',
            { 'data-testid': 'preview-dark', className: 'theme-dark', style: previewPalette },
            h(Button, { variant: 'primary' }, 'Save'),
            h('label', { htmlFor: 'preview-input' }, 'Preview input'),
            h(Input, { id: 'preview-input' }),
          ),
          h(
            'div',
            { 'data-testid': 'preview-light', className: 'theme-light', style: previewPalette },
            h(Button, { variant: 'primary' }, 'Save light'),
          ),
        ),
      );

      const outerEl = getByTestId('outer');
      const darkPreviewEl = getByTestId('preview-dark');
      const lightPreviewEl = getByTestId('preview-light');
      const previewBtn = getByRole('button', { name: 'Save' });
      const previewInput = getByLabelText('Preview input');

      assert.equal(resolveCssValue(outerEl, 'var(--color-accent)'), '#eb2020');
      assert.equal(resolveCssValue(outerEl, 'var(--color-accent-primary-ink)'), '#08080a');
      assert.equal(resolveCssValue(outerEl, 'var(--color-ring)'), '#eb2020');

      assert.equal(resolveCssValue(darkPreviewEl, 'var(--color-accent)'), '#121215');
      assert.equal(resolveCssValue(darkPreviewEl, 'var(--color-accent-soft)'), '#12121529');
      assert.equal(resolveCssValue(darkPreviewEl, 'var(--color-ring)'), '#e8e8ee');
      assert.equal(
        resolveCssValue(previewBtn, getComputedStyle(previewBtn).backgroundColor),
        '#121215',
      );
      assert.equal(resolveCssValue(previewBtn, getComputedStyle(previewBtn).color), '#ffffff');
      assert.equal(resolveCssValue(previewInput, 'var(--color-accent-soft)'), '#12121529');

      assert.equal(resolveCssValue(lightPreviewEl, 'var(--color-ring)'), '#121215');
      assert.equal(
        resolveCssValue(darkPreviewEl, 'var(--shadow-popover)'),
        '0 12px 32px #00000073',
      );
      assert.equal(
        resolveCssValue(lightPreviewEl, 'var(--shadow-popover)'),
        '0 12px 28px #0f172a1f',
      );
    } finally {
      styleEl.remove();
    }
  });
});
