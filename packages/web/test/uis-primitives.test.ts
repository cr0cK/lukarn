import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  derivePalette,
  deriveUisPalette,
  paletteProperties,
  uisPaletteProperties,
} from '@lukarn/shared';
import { JSDOM } from 'jsdom';
import { type CSSProperties, createElement as h, createRef } from 'react';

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

const { cleanup, fireEvent, render } = await import('@testing-library/react');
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
  });
});

describe('UIS Tier 1 Button', () => {
  it('defaults native buttons to type="button" and forwards refs', () => {
    const ref = createRef<HTMLButtonElement>();
    const { getByRole } = render(h(Button, { ref }, 'Save'));
    const btn = getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    assert.equal(btn.type, 'button');
    assert.equal(ref.current, btn);
    assert.ok(btn.className.includes('hover:text-primary-hover-foreground'));
  });

  it('shows inline spinner and sets disabled + aria-busy while loading', () => {
    const { getByRole } = render(h(Button, { loading: true }, 'Saving'));
    const btn = getByRole('button', { name: 'Saving' }) as HTMLButtonElement;
    assert.equal(btn.disabled, true);
    assert.equal(btn.getAttribute('aria-busy'), 'true');
    assert.ok(btn.querySelector('svg'), 'loading button must render inline spinner svg');
  });

  it('delegates to single interactive child with asChild without leaking button attributes', () => {
    const { getByRole } = render(
      h(
        Button,
        { asChild: true, loading: true, disabled: true, variant: 'outline' },
        h('a', { href: '/albums' }, 'Albums'),
      ),
    );
    const link = getByRole('link', { name: 'Albums' });
    assert.equal(link.getAttribute('href'), '/albums');
    assert.equal(link.hasAttribute('disabled'), false);
    assert.equal(link.hasAttribute('type'), false);
    assert.equal(link.hasAttribute('aria-busy'), false);
    assert.equal(link.getAttribute('data-slot'), 'button');
  });
});

describe('UIS Tier 1 Field + FieldControl accessibility wiring', () => {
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
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    assert.deepEqual(describedBy.split(' '), [
      'external-help',
      'album-title-error',
      'album-title-description',
    ]);
    assert.equal(getByRole('alert').textContent, 'Title is required');
  });

  it('preserves caller-supplied id on control and links FieldLabel to it', () => {
    const { getByLabelText } = render(
      h(
        Field,
        null,
        h(FieldLabel, null, 'Notes'),
        h(FieldControl, null, h(Textarea, { id: 'custom-notes' })),
      ),
    );
    const textarea = getByLabelText('Notes') as HTMLTextAreaElement;
    assert.equal(textarea.id, 'custom-notes');
    assert.equal(textarea.hasAttribute('aria-invalid'), false);
    assert.equal(textarea.hasAttribute('aria-describedby'), false);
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
    assert.equal(ref.current, input);
    assert.equal(input.type, 'password');
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.match(input.getAttribute('aria-describedby') ?? '', /-error$/);

    const toggle = getByRole('button', { name: 'Show the password' });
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
    assert.equal(combobox.id, 'role-field');
    assert.equal(combobox.getAttribute('aria-invalid'), 'true');
    assert.equal(combobox.getAttribute('aria-describedby'), 'role-field-error');
  });
});

describe('UIS Tier 1 Select sentinel and reset behavior', () => {
  it('supports sentinel all-option mapping and controlled-empty reset via value={null}', () => {
    let selected: string | null = 'a1';
    const { getByRole, rerender } = render(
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
        ),
      ),
    );

    const trigger = getByRole('combobox', { name: 'Album filter' });
    assert.match(trigger.textContent ?? '', /Summer/);

    fireEvent.click(trigger);
    fireEvent.click(getByRole('option', { name: 'All albums' }));
    assert.equal(selected, null);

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
    fireEvent.click(cb);
    assert.equal(checked, true);

    const sw = getByRole('switch', { name: 'Prewarm' });
    fireEvent.click(sw);
    assert.equal(switched, true);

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

describe('IdentitySection-style nested accent and theme overrides', () => {
  it('recomputes --color-primary* and --color-ring inside nested preview without leaking to outer theme', () => {
    const stylesCss = readFileSync(join(WEB, 'src/styles.css'), 'utf8');
    // Inject `.theme-dark` and `.theme-light` `--color-ring` rules plus `@theme inline`
    // bindings into JSDOM so `getComputedStyle` evaluates cascade resolution directly.
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      :root {
        --color-primary: var(--color-accent);
        --color-primary-foreground: var(--color-accent-primary-ink);
      }
      .theme-dark { --color-ring: var(--color-accent-ring-dark); }
      .theme-light { --color-ring: var(--color-accent-ring-light); }
    `;
    document.head.appendChild(styleEl);

    try {
      assert.ok(stylesCss.includes('--color-ring: var(--color-accent-ring-dark)'));
      assert.ok(stylesCss.includes('--color-ring: var(--color-accent-ring-light)'));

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

      const { getByTestId } = render(
        h(
          'div',
          { 'data-testid': 'outer', className: 'theme-light', style: outerPalette },
          h(
            'div',
            { 'data-testid': 'preview-dark', className: 'theme-dark', style: previewPalette },
            h(Button, { variant: 'primary' }, 'Save'),
          ),
          h(
            'div',
            { 'data-testid': 'preview-light', className: 'theme-light', style: previewPalette },
            h(Button, { variant: 'primary' }, 'Save light'),
          ),
        ),
      );

      const outerStyle = getComputedStyle(getByTestId('outer'));
      const darkPreviewStyle = getComputedStyle(getByTestId('preview-dark'));
      const lightPreviewStyle = getComputedStyle(getByTestId('preview-light'));

      assert.equal(outerStyle.getPropertyValue('--color-accent').trim(), '#eb2020');
      assert.equal(outerStyle.getPropertyValue('--color-accent-primary-ink').trim(), '#08080a');
      assert.equal(outerStyle.getPropertyValue('--color-ring').trim(), '#eb2020');

      assert.equal(darkPreviewStyle.getPropertyValue('--color-accent').trim(), '#121215');
      assert.equal(
        darkPreviewStyle.getPropertyValue('--color-accent-primary-ink').trim(),
        '#ffffff',
      );
      assert.equal(darkPreviewStyle.getPropertyValue('--color-ring').trim(), '#e8e8ee');

      assert.equal(lightPreviewStyle.getPropertyValue('--color-ring').trim(), '#121215');
    } finally {
      styleEl.remove();
    }
  });
});
