import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  DEFAULT_PRIMARY_COLOR,
  derivePalette,
  deriveUisPalette,
  paletteProperties,
  uisPaletteProperties,
} from '@lukarn/shared';

/**
 * The three files that must agree on what a theme is.
 *
 * `styles.css` binds the ramps, `public/theme.js` chooses one before the first
 * paint, and `src/lib/theme.ts` changes it afterwards. None of the three can
 * import from another — one is a stylesheet, one is served unbundled, one is
 * bundled — so the only thing keeping them in step is this file.
 *
 * The failure they guard against is silent in every other check: the page renders,
 * nothing is logged, and a returning reader simply gets a black flash, or a light
 * page framed by a black address bar.
 */

const WEB = fileURLToPath(new URL('..', import.meta.url));

const css = readFileSync(join(WEB, 'src/styles.css'), 'utf8');
const bootstrap = readFileSync(join(WEB, 'public/theme.js'), 'utf8');
const module = readFileSync(join(WEB, 'src/lib/theme.ts'), 'utf8');
const html = readFileSync(join(WEB, 'index.html'), 'utf8');

function blockBody(source: string, opening: string): string {
  const start = source.indexOf(opening);
  assert.notEqual(start, -1, `${opening} not found`);
  const brace = source.indexOf('{', start);
  assert.notEqual(brace, -1, `${opening} opening brace not found`);
  let depth = 0;
  for (let i = brace; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) {
      return source.slice(brace + 1, i);
    }
  }
  throw new Error(`Unclosed block for ${opening}`);
}

/** Extracts custom-property declarations (`--color-*`, `--shadow-*`) from a CSS block. */
function declarations(source: string, opening: string): Map<string, string> {
  const body = blockBody(source, opening);
  const found = new Map<string, string>();
  for (const [, name, value] of body.matchAll(/(--(?:color|shadow)-[\w-]+):\s*([^;]+);/g)) {
    found.set(name!, value!.trim());
  }
  return found;
}

/**
 * Static theme tokens: everything except dynamic `--color-accent*` defaults and
 * `--color-ring` (which is static in `@theme` and references `--color-accent-ring-*`
 * in `.theme-dark` / `.theme-light`).
 */
function staticTokens(source: string, opening: string): Map<string, string> {
  const all = declarations(source, opening);
  const out = new Map<string, string>();
  for (const [name, value] of all) {
    if (
      name.startsWith('--color-accent') ||
      name === '--color-ring' ||
      name === '--shadow-popover' ||
      name === '--shadow-dialog'
    ) {
      continue;
    }
    out.set(name, value);
  }
  return out;
}

/**
 * The legacy ink ramp declarations of a block, in order, keyed by property.
 */
function tokens(source: string, opening: string): Map<string, string> {
  const all = declarations(source, opening);
  const found = new Map<string, string>();
  for (const [name, value] of all) {
    if (/^--color-(?:ink-\d+|tint(?:-strong)?)$/.test(name)) {
      found.set(name, value);
    }
  }
  return found;
}

function parseHexRgba(hex: string): [number, number, number, number] {
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex.trim());
  assert.ok(match, `Expected 6- or 8-digit hex colour, got "${hex}"`);
  const rgb = Number.parseInt(match[1]!, 16);
  const alpha = match[2] ? Number.parseInt(match[2], 16) / 255 : 1;
  return [(rgb >> 16) & 0xff, (rgb >> 8) & 0xff, rgb & 0xff, alpha];
}

function compositeOver(fgHex: string, bgHex: string): [number, number, number] {
  const [fr, fg, fb, fa] = parseHexRgba(fgHex);
  const [br, bg, bb, ba] = parseHexRgba(bgHex);
  assert.equal(ba, 1, `Background "${bgHex}" must be opaque`);
  return [fr * fa + br * (1 - fa), fg * fa + bg * (1 - fa), fb * fa + bb * (1 - fa)];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number): number => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function wcagContrast(fg: string, bg: string): number {
  const bgRgb = parseHexRgba(bg);
  assert.equal(bgRgb[3], 1, `Background "${bg}" must be opaque`);
  const fgRgb = compositeOver(fg, bg);
  const l1 = relativeLuminance(fgRgb);
  const l2 = relativeLuminance([bgRgb[0], bgRgb[1], bgRgb[2]]);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('the ramps in styles.css', () => {
  it('maintains exact static-key parity across `@theme`, `.theme-dark`, and `.theme-light`', () => {
    const themeStatic = staticTokens(css, '@theme {');
    const darkStatic = staticTokens(css, '.theme-dark {');
    const lightStatic = staticTokens(css, '.theme-light {');

    assert.deepEqual([...themeStatic], [...darkStatic]);
    assert.deepEqual([...darkStatic.keys()], [...lightStatic.keys()]);

    // `--color-ring` is declared in all three blocks; `--shadow-*` aliases `--elevation-*`.
    assert.equal(declarations(css, '@theme {').get('--color-ring'), '#eb2020');
    for (const block of ['.theme-dark {', '.theme-light {']) {
      const decls = declarations(css, block);
      assert.equal(decls.get('--shadow-popover'), 'var(--elevation-popover)');
      assert.equal(decls.get('--shadow-dialog'), 'var(--elevation-dialog)');
    }
    assert.equal(
      declarations(css, '.theme-dark {').get('--color-ring'),
      'var(--color-accent-ring-dark)',
    );
    assert.equal(
      declarations(css, '.theme-light {').get('--color-ring'),
      'var(--color-accent-ring-light)',
    );
  });

  it('uses plain 6- or 8-digit hex for every literal colour custom property', () => {
    for (const block of ['@theme {', '.theme-dark {', '.theme-light {']) {
      for (const [name, value] of declarations(css, block)) {
        if (!name.startsWith('--color-')) continue;
        if (value.startsWith('var(')) continue;
        assert.match(
          value,
          /^#[0-9a-f]{6}([0-9a-f]{2})?$/i,
          `${block} ${name} must be 6- or 8-digit hex, got "${value}"`,
        );
      }
    }
  });

  it('declares `@theme inline` brand aliases and default `--color-accent-*` values in `@theme`', () => {
    const inlineDecls = declarations(css, '@theme inline {');
    assert.equal(inlineDecls.get('--color-primary'), 'var(--color-accent)');
    assert.equal(inlineDecls.get('--color-primary-hover'), 'var(--color-accent-dim)');
    assert.equal(inlineDecls.get('--color-primary-soft'), 'var(--color-accent-soft)');
    assert.equal(inlineDecls.get('--color-primary-foreground'), 'var(--color-accent-primary-ink)');
    assert.equal(
      inlineDecls.get('--color-primary-hover-foreground'),
      'var(--color-accent-dim-ink)',
    );
    assert.equal(inlineDecls.get('--shadow-popover'), 'var(--elevation-popover)');
    assert.equal(inlineDecls.get('--shadow-dialog'), 'var(--elevation-dialog)');

    const themeDecls = declarations(css, '@theme {');
    const expected = {
      ...paletteProperties(derivePalette(DEFAULT_PRIMARY_COLOR)),
      ...uisPaletteProperties(deriveUisPalette(DEFAULT_PRIMARY_COLOR)),
    };
    for (const [prop, value] of Object.entries(expected)) {
      assert.equal(themeDecls.get(prop), value, `@theme ${prop}`);
    }
  });

  it('declares a Chromium 79 `:focus` fallback using `--color-ring` alongside `:focus-visible`', () => {
    assert.match(
      css,
      /:focus\s*\{\s*outline:\s*2px solid var\(--color-ring\);\s*outline-offset:\s*2px;/,
    );
    assert.match(
      css,
      /:focus:where\(:not\(:focus-visible\)\)\s*\{\s*outline:\s*none;\s*outline-offset:\s*0;/,
    );
    assert.match(
      css,
      /:focus-visible\s*\{\s*outline:\s*2px solid var\(--color-ring\);\s*outline-offset:\s*2px;/,
    );
  });

  it('guarantees >= 4.5:1 WCAG AA contrast for all semantic pairs in dark and light themes', () => {
    for (const block of ['.theme-dark {', '.theme-light {']) {
      const map = declarations(css, block);
      const get = (name: string): string => {
        const value = map.get(name);
        assert.ok(value, `${block} missing ${name}`);
        return value;
      };

      const bg = get('--color-background');
      const card = get('--color-card');

      const textTokens = [
        '--color-foreground',
        '--color-card-foreground',
        '--color-muted-foreground',
        '--color-destructive-text',
        '--color-success-text',
        '--color-warning-text',
      ];
      for (const token of textTokens) {
        const fg = get(token);
        assert.ok(
          wcagContrast(fg, bg) >= 4.5,
          `${block} ${token} over --color-background < 4.5 (${wcagContrast(fg, bg).toFixed(2)})`,
        );
        assert.ok(
          wcagContrast(fg, card) >= 4.5,
          `${block} ${token} over --color-card < 4.5 (${wcagContrast(fg, card).toFixed(2)})`,
        );
      }

      const popoverBg = get('--color-popover');
      const popoverFg = get('--color-popover-foreground');
      const popoverContrast = wcagContrast(popoverFg, popoverBg);
      assert.ok(
        popoverContrast >= 4.5,
        `${block} --color-popover-foreground over --color-popover < 4.5 (${popoverContrast.toFixed(2)})`,
      );
      const [tintR, tintG, tintB] = compositeOver(get('--color-tint'), popoverBg);
      const popoverFocusedBg =
        '#' +
        [tintR, tintG, tintB].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
      const popoverFocusedContrast = wcagContrast(popoverFg, popoverFocusedBg);
      assert.ok(
        popoverFocusedContrast >= 4.5,
        `${block} --color-popover-foreground over focused --color-tint on --color-popover < 4.5 (${popoverFocusedContrast.toFixed(2)})`,
      );

      for (const [textToken, softToken] of [
        ['--color-destructive-text', '--color-destructive-soft'],
        ['--color-success-text', '--color-success-soft'],
        ['--color-warning-text', '--color-warning-soft'],
      ] as const) {
        for (const surface of [bg, card]) {
          const [r, g, b] = compositeOver(get(softToken), surface);
          const compositedHex =
            '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
          const ratio = wcagContrast(get(textToken), compositedHex);
          assert.ok(
            ratio >= 4.5,
            `${block} ${textToken} over ${softToken} on ${surface} < 4.5 (${ratio.toFixed(2)})`,
          );
        }
      }

      const destructiveFg = get('--color-destructive-foreground');
      for (const fillToken of ['--color-destructive', '--color-destructive-hover'] as const) {
        const ratio = wcagContrast(destructiveFg, get(fillToken));
        assert.ok(
          ratio >= 4.5,
          `${block} --color-destructive-foreground over ${fillToken} < 4.5 (${ratio.toFixed(2)})`,
        );
      }

      // SelectItem focus outline (--color-ring) draws over a --color-card halo (`inset 0 0 0 4px var(--color-card)`),
      // so every custom accent's computed --color-ring (including mid-greys #616161 / #8d8d8d) must achieve >= 3:1
      // against --color-card, alongside default #eb2020 against bg-tint over bg-popover.
      const cardHex = get('--color-card');
      for (const sampleAccent of ['#eb2020', '#616161', '#8d8d8d']) {
        const ringColor =
          block === '.theme-dark {'
            ? deriveUisPalette(sampleAccent).ringDark
            : deriveUisPalette(sampleAccent).ringLight;
        const cardContrast = wcagContrast(ringColor, cardHex);
        assert.ok(
          cardContrast >= 3.0,
          `${block} ${sampleAccent} ring (${ringColor}) over --color-card (${cardHex}) < 3.0 (${cardContrast.toFixed(2)})`,
        );
      }

      // Unchecked Checkbox border (--color-muted-foreground) must maintain >= 3:1 WCAG 1.4.11
      // non-text contrast against card, background, and input surfaces in both themes.
      const checkboxBorder = get('--color-muted-foreground');
      for (const surfaceToken of ['--color-card', '--color-background', '--color-input'] as const) {
        const surfaceHex = get(surfaceToken);
        const ratio = wcagContrast(checkboxBorder, surfaceHex);
        assert.ok(
          ratio >= 3.0,
          `${block} unchecked Checkbox border (${checkboxBorder}) over ${surfaceToken} (${surfaceHex}) < 3.0 (${ratio.toFixed(2)})`,
        );
      }
    }
  });

  it('put the panel above the page in both, which is what the rungs mean', () => {
    // `ink-850` is the panel and `ink-900` the page it is raised above. Dark
    // stacks downwards and light upwards, so the literal comparison inverts while
    // the relationship does not — and every `bg-ink-850` in the application is
    // written on the strength of that relationship holding.
    const dark = tokens(css, '.theme-dark {');
    const light = tokens(css, '.theme-light {');
    assert.ok(dark.get('--color-ink-850')! > dark.get('--color-ink-900')!);
    assert.ok(light.get('--color-ink-850')! > light.get('--color-ink-900')!);
  });

  it('keeps the text rungs in order, each one quieter than the last', () => {
    // `ink-100` is the text, and every rung below it is a step further back:
    // `ink-300` a secondary line, `ink-400` a muted one, `ink-500` a placeholder
    // or a counter. Call sites are written on that order alone — `VisitsSection`
    // puts "never" at `ink-500` beside a real date at `ink-400`, in the same
    // table — so a rung that overtook its neighbour would silently reverse a
    // dozen deliberate distinctions rather than break anything.
    const rungs = [100, 200, 300, 400, 500].map((n) => `--color-ink-${n}`);

    for (const [ramp, order] of [
      ['.theme-dark {', 'descending'],
      ['.theme-light {', 'ascending'],
    ] as const) {
      const values = rungs.map((name) => tokens(css, ramp).get(name)!);
      const sorted = [...values].sort();
      // Dark stacks downwards and light upwards, so the direction inverts while
      // "each step is quieter" does not.
      assert.deepEqual(
        values,
        order === 'ascending' ? sorted : sorted.reverse(),
        `${ramp}${order}`,
      );
    }
  });
});

describe('the pre-paint bootstrap', () => {
  it('is loaded blocking, from the head, after the meta it rewrites', () => {
    // `defer` or `type="module"` would let the stylesheet paint the dark page
    // first: anyone reading in light would watch it flash black on every load.
    const tag = /<script([^>]*)src="\/theme\.js"([^>]*)>/.exec(html);
    assert.ok(tag, 'index.html does not load /theme.js');
    assert.doesNotMatch(tag[1]! + tag[2]!, /defer|async|type=/);
    assert.ok(
      html.indexOf('name="theme-color"') < html.indexOf('src="/theme.js"'),
      'the script runs before the meta it edits has been parsed',
    );
  });

  it('starts the document on the ramp it can leave alone', () => {
    // The dark class ships in the file so the ramp is bound from the first byte;
    // the bootstrap then has nothing to do in the common case.
    assert.match(html, /<html\b[^>]*\sclass="theme-dark"/);
  });

  it('reads the key `lib/theme.ts` writes', () => {
    // Two spellings of the storage key is a choice that is saved and never read
    // back: the setting works, and the next visit forgets it.
    const key = /const STORAGE_KEY = '([^']+)'/.exec(module)?.[1];
    assert.ok(key);
    assert.ok(bootstrap.includes(`'${key}'`), `public/theme.js does not read ${key}`);
  });

  it('names the same classes the stylesheet binds', () => {
    for (const name of ['theme-dark', 'theme-light']) {
      assert.ok(css.includes(`.${name} {`), `styles.css binds no .${name}`);
      assert.ok(bootstrap.includes(`'${name}'`), `public/theme.js does not know ${name}`);
      assert.ok(module.includes(`'${name}'`), `lib/theme.ts does not know ${name}`);
    }
  });

  it('paints the browser chrome the colour of the page under it', () => {
    // `theme-color` frames the page on a phone. A light page under a black
    // address bar is the one part of the theme the application cannot repaint
    // itself, so both files that write it must name `--color-ink-900` / `--color-background`.
    const lightMap = declarations(css, '.theme-light {');
    const darkMap = declarations(css, '.theme-dark {');
    const light = lightMap.get('--color-ink-900');
    const dark = darkMap.get('--color-ink-900');

    assert.equal(lightMap.get('--color-background'), light);
    assert.equal(darkMap.get('--color-background'), dark);

    assert.ok(bootstrap.includes(`'${light}'`), `public/theme.js does not set ${light}`);
    assert.match(module, new RegExp(`dark: '${dark}', light: '${light}'`));
    assert.match(html, new RegExp(`<meta name="theme-color" content="${dark}"`));
  });
});
