import { createHash } from 'node:crypto';
import { Features, transform } from 'lightningcss';
import type { Plugin } from 'vite';

/**
 * Oldest engine the stylesheet must support, in Lightning CSS format
 * (`major << 16 | minor << 8 | patch`).
 *
 * Chromium 79 because `/diagnostic` reports it on a 2021 LG television browser
 * — a measurement, not an estimate. Tailwind v4 supports only Chromium 111 and
 * above: everything below bridges that thirty-two-version gap (D260809f).
 */
const OLDEST_ENGINE = { chrome: 79 << 16 };

/**
 * Symmetrical logical shorthands and the pair of physical properties saying the
 * same thing while writing direction is left-to-right.
 *
 * Only **shorthands** belong here. The `-start` / `-end` forms genuinely depend
 * on direction and have no unconditional physical equivalent; Tailwind emits
 * them only for `ps-*` / `pe-*`, which this repository does not use.
 */
const PHYSICAL_EQUIVALENTS: Record<string, readonly [string, string]> = {
  'padding-inline': ['padding-left', 'padding-right'],
  'padding-block': ['padding-top', 'padding-bottom'],
  'margin-inline': ['margin-left', 'margin-right'],
  'margin-block': ['margin-top', 'margin-bottom'],
  'inset-inline': ['left', 'right'],
  'inset-block': ['top', 'bottom'],
  'scroll-padding-inline': ['scroll-padding-left', 'scroll-padding-right'],
  'scroll-padding-block': ['scroll-padding-top', 'scroll-padding-bottom'],
  'scroll-margin-inline': ['scroll-margin-left', 'scroll-margin-right'],
  'scroll-margin-block': ['scroll-margin-top', 'scroll-margin-bottom'],
};

const SHORTHAND_NAMES = Object.keys(PHYSICAL_EQUIVALENTS).join('|');
const DECLARATION = new RegExp(`(^|[{;])\\s*(${SHORTHAND_NAMES})\\s*:\\s*([^;}]+)`, 'g');

/** A two-component value — `5px 9px` — depends on writing direction. */
function hasTwoComponents(value: string): boolean {
  // Whitespace outside parentheses separates two components; whitespace in
  // `calc(var(--spacing) * 5)` separates none.
  return /\s(?![^(]*\))/.test(value.trim());
}

/**
 * Precedes every symmetrical logical shorthand with its physical equivalent.
 *
 * **Order is the whole mechanism**: the logical shorthand remains last, so an
 * engine that knows it applies it and still respects writing direction. An
 * engine that ignores it drops that declaration and keeps both physical ones.
 *
 * Lightning CSS can lower this itself but **refuses when the value contains
 * `var()`**: it cannot know how many components it will expand into. That is
 * exactly the form Tailwind v4 emits for its spacing scale,
 * `calc(var(--spacing) * 5)` — every application `px-*` and `py-*`. Hence this
 * supplement.
 */
export function addPhysicalFallbacks(css: string): string {
  return css.replace(DECLARATION, (whole, before: string, property: string, value: string) => {
    if (hasTwoComponents(value)) return whole;
    const [first, second] = PHYSICAL_EQUIVALENTS[property]!;
    return `${before}${first}:${value};${second}:${value};${property}:${value}`;
  });
}

/**
 * The three independent transform properties in composition order, and the
 * `transform` fragment replacing them.
 */
const TRANSFORM_SLOTS = ['translate', 'rotate', 'scale'] as const;
const TRANSFORM_DECLARATION = new RegExp(
  `(^|[{;])\\s*(${TRANSFORM_SLOTS.join('|')})\\s*:\\s*([^;}]+)`,
  'g',
);

/**
 * Rule resetting all three slots to empty on every element.
 *
 * Without it, a transformed parent would pass rotation to its children: custom
 * properties inherit, while `transform` does not. Tailwind takes the same
 * precaution for its own variables.
 *
 * **It remains in a layer while any layer exists**: an unlayered rule outranks
 * every layered one, so the reset overrode the utility it should only precede
 * and no transform worked. `properties` is Tailwind's first declared and least
 * important layer. `flattenLayers` later removes layers from all rules together,
 * after which specificity gives the same result: `*` does not beat `.rotate-90`.
 */
const TRANSFORM_RESET =
  '@layer properties{*,::before,::after,::backdrop{--lukarn-translate: ;--lukarn-rotate: ;--lukarn-scale: }}';

const COMPOSED_TRANSFORM =
  'transform:var(--lukarn-translate) var(--lukarn-rotate) var(--lukarn-scale)';

/** Splits a value on top-level whitespace — `var(--a) var(--b)`. */
function topLevelParts(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const c of value.trim()) {
    if (c === '(') depth++;
    else if (c === ')') depth--;
    if (depth === 0 && /\s/.test(c)) {
      if (current) parts.push(current);
      current = '';
    } else current += c;
  }
  if (current) parts.push(current);
  return parts;
}

/**
 * Gives a bare `var()` the neutral fallback for its position.
 *
 * Tailwind initialises `--tw-translate-*` through `@property` and supplies a
 * fallback only under an `@supports` targeting Safari and Firefox. Relying on it
 * would make centring depend on detection written for other engines: an
 * uninitialised variable would invalidate the whole `transform`, leaving the
 * element completely still.
 */
function withNeutralFallback(part: string, neutral: string): string {
  return /^var\(\s*--[\w-]+\s*\)$/.test(part) ? `${part.slice(0, -1)},${neutral})` : part;
}

/** `transform` function equivalent to an independent property. */
function transformFunction(property: string, value: string): string {
  const parts = topLevelParts(value);
  if (property === 'translate') {
    const [x, y, z] = parts.map((p) => withNeutralFallback(p, '0'));
    if (z) return `translate3d(${x},${y},${z})`;
    return `translate(${x!},${y ?? '0'})`;
  }
  if (property === 'scale') {
    const [x, y] = parts.map((p) => withNeutralFallback(p, '1'));
    return `scale(${x!},${y ?? x!})`;
  }
  return `rotate(${parts.map((p) => withNeutralFallback(p, '0deg')).join(' ')})`;
}

/**
 * Replaces `translate`, `rotate` and `scale` with a composed `transform`.
 *
 * These independent properties exist only from Chromium 104, while Tailwind v4
 * emits them for all transform utilities. On an older engine,
 * `-translate-y-1/2` centres nothing — this shifted the search-field magnifier
 * beneath its text.
 *
 * **Replace in place, not as an `@supports` fallback.** A recent engine would
 * otherwise apply both `translate` and `transform`, moving twice. Using
 * `transform` everywhere yields the same result at the cost of an older property.
 *
 * **All three slots use variables** instead of writing the function directly, or
 * two utilities on one element — `rotate-90 -translate-y-1/2` — would compete
 * for `transform` and the last would erase the first. Slots compose in the right
 * order, while an empty slot produces nothing during substitution.
 */
export function replaceIndependentTransforms(css: string): string {
  let touched = false;
  const out = css.replace(
    TRANSFORM_DECLARATION,
    (_whole, before: string, property: string, value: string) => {
      touched = true;
      const slot = `--lukarn-${property}`;
      return `${before}${slot}:${transformFunction(property, value)};${COMPOSED_TRANSFORM}`;
    },
  );
  return touched ? `${TRANSFORM_RESET}${out}` : out;
}

/**
 * Tailwind's initialisation of its own `--tw-*` variables, and the browser sniff
 * it hides behind.
 *
 * Every utility built from a variable dereferences it unconditionally:
 * `.border` is `border-style: var(--tw-border-style); border-width: 1px`, and
 * `.outline` is `outline-style: var(--tw-outline-style); outline-width: 1px`.
 * The value comes from `@property`, which does not exist before Chromium 85.
 * Tailwind knows this and ships a fallback block — but gated behind
 * `@supports ((-webkit-hyphens: none) and …) or ((-moz-orient: inline) and …)`,
 * a **detection written for Safari and Firefox**. Chromium 79 matches neither
 * and has no `@property` either, so the variables are simply never set.
 *
 * An unset variable does not fall back to anything: `border-style:
 * var(--tw-border-style)` is invalid at computed-value time, `border-style`
 * reverts to its initial `none`, and **every border in the application
 * disappears** — the top bar's hairline, every panel, every field. The same for
 * `outline-*`, `--tw-divide-*` and `--tw-space-*`.
 *
 * This is the same defect `replaceIndependentTransforms` fixes for
 * `--tw-translate-*`, met from the other end: there, the fallback was missing at
 * the call site; here, it exists but is addressed to two other engines.
 *
 * The block is matched by **shape**, not by that condition string: an
 * `@supports` containing nothing but a `*, ::before, ::after, ::backdrop` rule of
 * custom properties is Tailwind's initialisation and nothing else. Matching the
 * sniff itself would silently stop working the day it is reworded.
 */
const VARIABLE_INITIALISATION =
  /@supports\s*\(([^{}]*)\)\s*\{\s*(\*(?:\s*,\s*::?[a-z-]+)*)\s*\{([^{}]*)\}\s*\}/g;

/** True when every declaration initialises a Tailwind `--tw-*` internal custom property outside a `color-mix()` guard. */
function isTailwindInitialisationBlock(condition: string, declarations: string): boolean {
  const tokenSafeCondition = blankCssStringsAndComments(condition);
  if (
    isColorMixSupportCondition(tokenSafeCondition) ||
    findFunctionCallIndices(tokenSafeCondition, ['color-mix']).length > 0
  ) {
    return false;
  }
  const entries = declarations
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean);
  return entries.length > 0 && entries.every((d) => d.startsWith('--tw-'));
}

/**
 * Applies Tailwind's variable initialisation to every engine instead of two.
 *
 * The guard is **replaced**, not duplicated: applying these values everywhere is
 * strictly what the block is for, and an engine with `@property` computes exactly
 * the same thing from them — Tailwind already sends this block to Safari and
 * Firefox versions that have `@property`, for the same reason.
 *
 * Specificity is unchanged: `*` loses to every utility class, so `outline-none`
 * still overrides `--tw-outline-style` where it is asked to.
 */
export function unguardVariableInitialisation(css: string): string {
  return css.replace(
    VARIABLE_INITIALISATION,
    (whole, condition: string, selector: string, declarations: string) =>
      isTailwindInitialisationBlock(condition, declarations)
        ? `${selector}{${declarations}}`
        : whole,
  );
}

/** Index of the closing quote for a CSS string opened at `debut`. */
function finDeChaine(css: string, debut: number): number {
  const quote = css[debut];
  for (let i = debut + 1; i < css.length; i++) {
    if (css[i] === '\\') i++;
    else if (css[i] === quote) return i;
  }
  return css.length;
}

function readCssIdentChar(css: string, i: number): { ch: string; next: number } | null {
  if (i >= css.length) return null;
  if (css[i] !== '\\') return { ch: css[i]!.toLowerCase(), next: i + 1 };
  let j = i + 1;
  if (j >= css.length || css[j] === '\n' || css[j] === '\r' || css[j] === '\f') return null;
  let hex = '';
  while (j < css.length && hex.length < 6 && /[0-9a-fA-F]/.test(css[j]!)) {
    hex += css[j];
    j++;
  }
  if (hex.length > 0) {
    if (css[j] === '\r' && css[j + 1] === '\n') j += 2;
    else if (
      j < css.length &&
      (css[j] === ' ' || css[j] === '\t' || css[j] === '\n' || css[j] === '\r' || css[j] === '\f')
    ) {
      j++;
    }
    const code = Number.parseInt(hex, 16);
    return {
      ch: code > 0 && code <= 0x10ffff ? String.fromCodePoint(code).toLowerCase() : '',
      next: j,
    };
  }
  return { ch: css[j]!.toLowerCase(), next: j + 1 };
}

function hasOddBackslashesBefore(css: string, pos: number): boolean {
  let count = 0;
  for (let i = pos - 1; i >= 0 && css[i] === '\\'; i--) count++;
  return count % 2 === 1;
}

function isPrecededByCssIdentChar(css: string, start: number): boolean {
  if (start <= 0) return false;
  const prev = css[start - 1]!;
  if (/[a-zA-Z0-9_-]/.test(prev) || prev.charCodeAt(0) >= 0x80) return true;
  if (prev !== '\n' && prev !== '\r' && prev !== '\f' && hasOddBackslashesBefore(css, start - 1)) {
    return true;
  }
  if (prev === ' ' || prev === '\t' || prev === '\n' || prev === '\r' || prev === '\f') {
    let k = start - 1;
    if (prev === '\n' && k > 0 && css[k - 1] === '\r') k--;
    let hexCount = 0;
    while (k > 0 && hexCount < 6 && /[0-9a-fA-F]/.test(css[k - 1]!)) {
      k--;
      hexCount++;
    }
    if (hexCount > 0 && hasOddBackslashesBefore(css, k)) return true;
  }
  return false;
}

/**
 * If `start` begins an unquoted CSS `url(...)` token (including escaped keywords
 * such as `u\72l(...)`), returns the index of its closing `)` (or `css.length` if
 * unterminated). Quoted `url("...")` calls return `null` so the caller lets
 * `finDeChaine` handle the string.
 */
function endOfUnquotedUrl(css: string, start: number): number | null {
  if (isPrecededByCssIdentChar(css, start)) return null;
  if (start > 0 && (css[start - 1] === '#' || css[start - 1] === '@')) return null;
  let i = start;
  for (const target of ['u', 'r', 'l']) {
    const step = readCssIdentChar(css, i);
    if (!step || step.ch !== target) return null;
    i = step.next;
  }
  if (css[i] !== '(') return null;
  i++;
  while (i < css.length && /\s/.test(css[i]!)) i++;
  if (i >= css.length || css[i] === '"' || css[i] === "'") return null;
  for (; i < css.length; i++) {
    if (css[i] === '\\') i++;
    else if (css[i] === ')') return i;
  }
  return css.length;
}

/**
 * Index of the closing brace matching the one opened at `ouverture`.
 *
 * Skip strings, comments, and unquoted `url(...)` tokens so literal braces
 * inside `content: "}"` or `url(/x{y)` cannot close or swallow blocks early.
 */
function accoladeFermante(css: string, ouverture: number): number {
  let profondeur = 0;
  for (let i = ouverture; i < css.length; i++) {
    const c = css[i];
    if (c === '\\') {
      const urlEnd = endOfUnquotedUrl(css, i);
      i = urlEnd !== null ? urlEnd : i + 1;
    } else if (c === '/' && css[i + 1] === '*') {
      const close = css.indexOf('*/', i + 2);
      i = close < 0 ? css.length : close + 1;
    } else if (c === '"' || c === "'") i = finDeChaine(css, i);
    else if (c === 'u' || c === 'U') {
      const urlEnd = endOfUnquotedUrl(css, i);
      if (urlEnd !== null) i = urlEnd;
    } else if (c === '{') profondeur++;
    else if (c === '}' && --profondeur === 0) return i;
  }
  return css.length;
}

function findRuleDelimiter(
  css: string,
  from: number,
): { terminator: '{' | ';' | null; index: number } {
  let parenDepth = 0;
  let bracketDepth = 0;
  for (let i = from; i < css.length; i++) {
    const c = css[i];
    if (c === '\\') i++;
    else if (c === '/' && css[i + 1] === '*') {
      const close = css.indexOf('*/', i + 2);
      i = close < 0 ? css.length : close + 1;
    } else if (c === '"' || c === "'") i = finDeChaine(css, i);
    else if (c === 'u' || c === 'U') {
      const urlEnd = endOfUnquotedUrl(css, i);
      if (urlEnd !== null) i = urlEnd;
    } else if (c === '(') parenDepth++;
    else if (c === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (c === '[') bracketDepth++;
    else if (c === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (parenDepth === 0 && bracketDepth === 0 && (c === '{' || c === ';')) {
      return { terminator: c, index: i };
    }
  }
  return { terminator: null, index: css.length };
}

function scanAtRules(
  css: string,
  atRules: string | readonly string[],
  onRule: (
    ruleStart: number,
    terminator: '{' | ';' | null,
    delimIndex: number,
    closeBrace: number,
    matchedRule: string,
  ) => string | null,
): string {
  const targets = typeof atRules === 'string' ? [atRules] : atRules;
  let out = '';
  let i = 0;
  let atStatementStart = true;
  let inCustomPropDecl = false;
  let inCustomPropValue = false;
  let parenDepth = 0;
  let bracketDepth = 0;
  let valueBraceDepth = 0;

  while (i < css.length) {
    const c = css[i]!;
    if (c === '/' && css[i + 1] === '*') {
      const close = css.indexOf('*/', i + 2);
      const end = close < 0 ? css.length : close + 2;
      out += css.slice(i, end);
      i = end;
      continue;
    }
    if (c === '"' || c === "'") {
      const end = finDeChaine(css, i);
      const sliceEnd = Math.min(css.length, end + 1);
      out += css.slice(i, sliceEnd);
      i = sliceEnd;
      atStatementStart = false;
      continue;
    }
    if (
      atStatementStart &&
      parenDepth === 0 &&
      bracketDepth === 0 &&
      valueBraceDepth === 0 &&
      (c === '-' || c === '\\')
    ) {
      const first = readCssIdentChar(css, i);
      const second = first?.ch === '-' ? readCssIdentChar(css, first.next) : null;
      if (second?.ch === '-') {
        inCustomPropDecl = true;
        out += css.slice(i, second.next);
        i = second.next;
        atStatementStart = false;
        continue;
      }
    }
    if (c === 'u' || c === 'U' || c === '\\') {
      const urlEnd = endOfUnquotedUrl(css, i);
      if (urlEnd !== null) {
        const sliceEnd = Math.min(css.length, urlEnd + 1);
        out += css.slice(i, sliceEnd);
        i = sliceEnd;
        atStatementStart = false;
        continue;
      }
      if (c === '\\') {
        out += c + (css[i + 1] ?? '');
        i += 2;
        atStatementStart = false;
        continue;
      }
    }
    const matchedRule =
      parenDepth === 0 &&
      bracketDepth === 0 &&
      valueBraceDepth === 0 &&
      atStatementStart &&
      c === '@'
        ? targets.find(
            (rule) =>
              css.startsWith(rule, i) &&
              (css[i + rule.length] === '{' ||
                css[i + rule.length] === ';' ||
                css[i + rule.length] === '(' ||
                /\s/.test(css[i + rule.length] ?? '') ||
                css.startsWith('/*', i + rule.length)),
          )
        : undefined;
    if (matchedRule) {
      const { terminator, index } = findRuleDelimiter(css, i + matchedRule.length);
      const closeBrace = terminator === '{' ? accoladeFermante(css, index) : css.length;
      const handled = onRule(i, terminator, index, closeBrace, matchedRule);
      if (handled !== null) {
        if (terminator === null) {
          out += css.slice(i);
          break;
        }
        out += handled;
        i = terminator === ';' ? index + 1 : closeBrace + 1;
        atStatementStart = true;
        inCustomPropDecl = false;
        inCustomPropValue = false;
        continue;
      }
    }

    out += c;
    if (c === '(') {
      parenDepth++;
      atStatementStart = false;
    } else if (c === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      atStatementStart = false;
    } else if (c === '[') {
      bracketDepth++;
      atStatementStart = false;
    } else if (c === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      atStatementStart = false;
    } else if (parenDepth === 0 && bracketDepth === 0) {
      if (valueBraceDepth > 0) {
        if (c === '{') valueBraceDepth++;
        else if (c === '}') valueBraceDepth--;
        atStatementStart = false;
      } else if (c === '{') {
        if (inCustomPropValue) {
          valueBraceDepth++;
          atStatementStart = false;
        } else {
          atStatementStart = true;
          inCustomPropDecl = false;
        }
      } else if (c === '}' || c === ';') {
        atStatementStart = true;
        inCustomPropDecl = false;
        inCustomPropValue = false;
      } else {
        if (inCustomPropDecl && c === ':') {
          inCustomPropValue = true;
        }
        if (!/\s/.test(c)) atStatementStart = false;
      }
    }
    i++;
  }

  return out;
}

/**
 * Removes cascade layers while leaving their contents in place.
 *
 * `@layer` does not exist before Chromium 99, and an unknown at-rule is discarded
 * **with its block**: on a conforming engine, the 91% of the stylesheet Tailwind
 * v4 encloses in layers disappears and the application renders entirely unstyled.
 * The television behind D260809f escaped through a lenient parser retaining the
 * content; a nearby but newer one follows the rule and displayed nothing (D260809i).
 *
 * **Flattening does not change the cascade** because Tailwind declares layers in
 * emission order — `properties`, `theme`, `base`, `components`, `utilities` —
 * and nothing outside a layer is a style rule: only `@property` and `@keyframes`,
 * which the cascade does not arbitrate. Text order and specificity therefore
 * produce the same result as layers on every engine.
 */
export function flattenLayers(css: string): string {
  if (!css.includes('@layer')) return css;

  return scanAtRules(css, '@layer', (_layerStart, terminator, delimIndex, closeBrace) => {
    // `@layer a, b;` only orders layers: without them, nothing remains to say.
    if (terminator === ';') return '';
    if (terminator === null) return '';
    // Recurse because a layer may contain another, as Tailwind does.
    return flattenLayers(css.slice(delimIndex + 1, closeBrace));
  });
}

function unwrapParens(value: string): string {
  let s = value.trim();
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0;
    let wrapsWhole = true;
    for (let i = 0; i < s.length - 1; i++) {
      const ch = s[i]!;
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        i = finDeChaine(s, i);
        continue;
      }
      if (ch === '/' && s[i + 1] === '*') {
        const close = s.indexOf('*/', i + 2);
        i = close < 0 ? s.length : close + 1;
        continue;
      }
      if (ch === '(') depth++;
      else if (ch === ')' && --depth === 0) {
        wrapsWhole = false;
        break;
      }
    }
    if (!wrapsWhole) break;
    s = s.slice(1, -1).trim();
  }
  return s;
}

function readCssIdent(css: string, start: number): { ident: string; next: number } | null {
  let ident = '';
  let j = start;
  while (j < css.length) {
    const cur = css[j]!;
    if (cur === '\\') {
      const step = readCssIdentChar(css, j);
      if (!step) break;
      ident += step.ch;
      j = step.next;
    } else if (/[a-zA-Z0-9_-]/.test(cur) || cur.charCodeAt(0) >= 0x80) {
      ident += cur.toLowerCase();
      j++;
    } else {
      break;
    }
  }
  return j > start ? { ident, next: j } : null;
}

function findFunctionCallIndices(
  css: string,
  names: readonly string[],
  allowWhitespaceBeforeParen = false,
): number[] {
  const indices: number[] = [];
  let i = 0;
  while (i < css.length) {
    const ch = css[i]!;
    if (ch === '"' || ch === "'") {
      i = finDeChaine(css, i) + 1;
      continue;
    }
    if (ch === '/' && css[i + 1] === '*') {
      const close = css.indexOf('*/', i + 2);
      i = close < 0 ? css.length : close + 2;
      continue;
    }
    if (ch === '\\' || /[a-zA-Z0-9_-]/.test(ch) || ch.charCodeAt(0) >= 0x80) {
      const parsed = readCssIdent(css, i);
      if (parsed) {
        let k = parsed.next;
        if (allowWhitespaceBeforeParen) {
          while (k < css.length && /\s/.test(css[k]!)) k++;
        }
        const prev = i > 0 ? css[i - 1] : '';
        if (prev !== '#' && prev !== '@' && css[k] === '(' && names.includes(parsed.ident)) {
          indices.push(i);
        }
        i = parsed.next;
        continue;
      }
    }
    i++;
  }
  return indices;
}

function containsDeferredSubstitutionFunction(css: string): boolean {
  return findFunctionCallIndices(css, ['var', 'env'], true).length > 0;
}

function splitTopLevelSupportKeyword(condition: string, keyword: 'and' | 'or'): string[] | null {
  const parts: string[] = [];
  let depth = 0;
  let lastSplit = 0;
  let i = 0;
  const len = keyword.length;
  while (i < condition.length) {
    const ch = condition[i]!;
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      i = finDeChaine(condition, i) + 1;
      continue;
    }
    if (ch === '/' && condition[i + 1] === '*') {
      const close = condition.indexOf('*/', i + 2);
      i = close < 0 ? condition.length : close + 2;
      continue;
    }
    if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      if (depth > 0) depth--;
    } else if (
      depth === 0 &&
      condition.slice(i, i + len).toLowerCase() === keyword &&
      (i === 0 || /[\s)]/.test(condition[i - 1]!)) &&
      (i + len === condition.length || /[\s(]/.test(condition[i + len]!))
    ) {
      parts.push(condition.slice(lastSplit, i));
      lastSplit = i + len;
      i += len;
      continue;
    }
    i++;
  }
  if (parts.length === 0) return null;
  parts.push(condition.slice(lastSplit));
  return parts;
}

function isColorMixSupportCondition(condition: string): boolean {
  const inner = unwrapParens(condition);
  const leading = readCssIdent(inner, 0);
  if (
    leading?.ident === 'not' &&
    (leading.next === inner.length || /[\s(]/.test(inner[leading.next]!))
  ) {
    return false;
  }

  const orTerms = splitTopLevelSupportKeyword(inner, 'or');
  if (orTerms) return orTerms.every((term) => isColorMixSupportCondition(term));

  const andTerms = splitTopLevelSupportKeyword(inner, 'and');
  if (andTerms) return andTerms.some((term) => isColorMixSupportCondition(term));

  // `var()` and `env()` defer CSS grammar validation until computed-value time,
  // so legacy engines can accept the query even when `color-mix()` is unsupported.
  if (containsDeferredSubstitutionFunction(inner)) return false;
  if (!leading || leading.ident !== 'color') return false;
  let pos = leading.next;
  while (pos < inner.length && /\s/.test(inner[pos]!)) pos++;
  if (inner[pos] !== ':') return false;
  pos++;
  while (pos < inner.length && /\s/.test(inner[pos]!)) pos++;
  const fn = readCssIdent(inner, pos);
  if (!fn || fn.ident !== 'color-mix' || inner[fn.next] !== '(') return false;
  let depth = 0;
  for (let i = fn.next; i < inner.length; i++) {
    const ch = inner[i]!;
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      i = finDeChaine(inner, i);
      continue;
    }
    if (ch === '/' && inner[i + 1] === '*') {
      const close = inner.indexOf('*/', i + 2);
      i = close < 0 ? inner.length : close + 1;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0) {
      return /^(?:\s*!\s*important)?$/i.test(inner.slice(i + 1));
    }
  }
  return false;
}

/**
 * Replaces quoted CSS strings and comments so escaped characters, comment text,
 * or string contents cannot spoof `@supports` guards or hide `color-mix()`/`oklch()`.
 */
function blankCssStringsAndComments(css: string): string {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const c = css[i]!;
    if (c === '/' && css[i + 1] === '*') {
      const close = css.indexOf('*/', i + 2);
      out += ' ';
      i = close < 0 ? css.length : close + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const end = finDeChaine(css, i);
      out += `${c}${c}`;
      i = end + 1;
      continue;
    }
    if (c === 'u' || c === 'U' || c === '\\') {
      const urlEnd = endOfUnquotedUrl(css, i);
      if (urlEnd !== null) {
        out += 'url()';
        i = urlEnd + 1;
        continue;
      }
      if (c === '\\') {
        out += c + (css[i + 1] ?? '');
        i += 2;
        continue;
      }
    }
    out += c;
    i++;
  }
  return out;
}

/**
 * Strips `@supports (...) { ... }` blocks whose condition checks `color-mix(`.
 *
 * Tailwind v4 emits progressive-enhancement `@supports (color:color-mix(...))`
 * blocks around plain-hex fallbacks and Preflight `::placeholder`. Any
 * `color-mix(` remaining outside those guarded blocks has no fallback and drops
 * the property on Chromium 79 (D260809f).
 */
function stripImportSupportsCondition(statement: string): string {
  const supportsCalls = findFunctionCallIndices(statement, ['supports'], true);
  if (supportsCalls.length === 0) return statement;
  let out = '';
  let cursor = 0;
  for (const callStart of supportsCalls) {
    if (callStart < cursor) continue;
    const openParen = statement.indexOf('(', callStart);
    if (openParen < 0) continue;
    let depth = 0;
    let closeParen = statement.length;
    for (let i = openParen; i < statement.length; i++) {
      const ch = statement[i]!;
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        i = finDeChaine(statement, i);
        continue;
      }
      if (ch === '/' && statement[i + 1] === '*') {
        const close = statement.indexOf('*/', i + 2);
        i = close < 0 ? statement.length : close + 1;
        continue;
      }
      if (ch === '(') depth++;
      else if (ch === ')' && --depth === 0) {
        closeParen = i;
        break;
      }
    }
    out += statement.slice(cursor, openParen + 1) + ')';
    cursor = closeParen + 1;
  }
  return out + statement.slice(cursor);
}

function stripGuardedColorMixBlocks(css: string): string {
  if (!css.includes('@supports') && !css.includes('@container') && !css.includes('@import')) {
    return css;
  }

  return scanAtRules(
    css,
    ['@supports', '@container', '@import'],
    (ruleStart, terminator, delimIndex, closeBrace, matchedRule) => {
      if (matchedRule === '@import') {
        if (terminator !== ';') return null;
        return stripImportSupportsCondition(css.slice(ruleStart, delimIndex + 1));
      }
      if (terminator !== '{') return null;
      if (matchedRule === '@supports') {
        const condition = css.slice(ruleStart + '@supports'.length, delimIndex);
        if (isColorMixSupportCondition(condition)) return '';
      }
      // Strip non-guard `@supports` and `@container style(...)` preludes in one
      // linear pass so query expressions are not misclassified as declarations.
      const body = css.slice(delimIndex + 1, closeBrace);
      return `${matchedRule} (){${stripGuardedColorMixBlocks(body)}}`;
    },
  );
}

/**
 * Checks that lowering missed nothing and reports what it finds.
 *
 * Without this check, a Tailwind change altering its output shape would be
 * invisible: the build and tests would pass, while the defect appeared only on
 * somebody else's television with no link to the version upgrade.
 */
export function findUnloweredDeclarations(css: string): string[] {
  const problems: string[] = [];
  const tokenSafeCss = blankCssStringsAndComments(css);

  const oklchIndices = findFunctionCallIndices(tokenSafeCss, ['oklch']);
  if (oklchIndices.length > 0) {
    const start = oklchIndices[0]!;
    const end = tokenSafeCss.indexOf(')', start);
    problems.push(
      `${oklchIndices.length} oklch() call(s): ${tokenSafeCss.slice(start, end >= 0 ? end + 1 : start + 60)}`,
    );
  }

  const unguarded = stripGuardedColorMixBlocks(tokenSafeCss);
  const colorMixIndices = findFunctionCallIndices(unguarded, ['color-mix']);
  if (colorMixIndices.length > 0) {
    const first = colorMixIndices[0]!;
    problems.push(
      `${colorMixIndices.length} unguarded color-mix() call(s): ${unguarded.slice(first, first + 60)}`,
    );
  }

  if (tokenSafeCss.includes('@layer')) {
    const couches: string[] = [];
    scanAtRules(tokenSafeCss, '@layer', (layerStart, terminator, delimIndex) => {
      if (terminator === null) return null;
      couches.push(tokenSafeCss.slice(layerStart, delimIndex + 1));
      return '';
    });
    if (couches.length > 0) {
      problems.push(`${couches.length} unflattened @layer block(s): ${couches[0]}`);
    }
  }

  const independent = css.match(TRANSFORM_DECLARATION);
  if (independent) {
    problems.push(
      `${independent.length} independent transform propert(y/ies): ${independent[0]!.trim()}`,
    );
  }

  // A `--tw-*` initialisation still trapped behind a browser sniff. Left there,
  // the utilities that read it produce nothing on an engine the sniff excludes —
  // borders, outlines and dividers, all silently absent (see
  // `unguardVariableInitialisation`).
  for (const [, condition, , declarations] of css.matchAll(VARIABLE_INITIALISATION)) {
    if (isTailwindInitialisationBlock(condition!, declarations!)) {
      problems.push(
        `custom-property initialisation still inside @supports: ${declarations!.slice(0, 60)}…`,
      );
    }
  }

  // The single value that proves the hoist happened. Named explicitly because the
  // check above passes just as well when Tailwind stops emitting the block at all,
  // and "nothing to hoist" and "hoisted" must not look alike.
  if (css.includes('var(--tw-border-style)') && !/(^|[{;])--tw-border-style:/.test(css)) {
    problems.push('--tw-border-style is read but never set: every border would vanish');
  }

  // Allow a logical shorthand when a physical equivalent precedes it in the same
  // declaration group — exactly what `addPhysicalFallbacks` adds.
  for (const found of css.matchAll(new RegExp(`(^|[{;])\\s*(${SHORTHAND_NAMES})\\s*:`, 'g'))) {
    const property = found[2]!;
    const [first] = PHYSICAL_EQUIVALENTS[property]!;
    const before = css.slice(Math.max(0, found.index - 200), found.index);
    if (!before.includes(`${first}:`)) {
      problems.push(
        `${property} without a physical fallback: …${css.slice(found.index, found.index + 60)}`,
      );
    }
  }

  return problems;
}

/**
 * Lowers a stylesheet to the oldest supported engine: `oklch()` to `rgb()`,
 * logical properties to physical, missing prefixes, Tailwind's own variables
 * initialised for everyone, and flattened cascade layers.
 *
 * **Flattening comes last** because `replaceIndependentTransforms` adds a layer
 * itself: reversing them would leave the one at-rule these engines discard with
 * its contents.
 */
export function lowerForLegacyEngines(css: string, filename = 'style.css'): string {
  const lowered = transform({
    filename,
    code: Buffer.from(css),
    minify: true,
    targets: OLDEST_ENGINE,
    // Without this flag, Lightning CSS converts logical properties only when it
    // considers it essential and lets `margin-inline: auto` through.
    include: Features.LogicalProperties,
  }).code.toString();

  return flattenLayers(
    replaceIndependentTransforms(unguardVariableInitialisation(addPhysicalFallbacks(lowered))),
  );
}

/** Short content fingerprint in the same form as Vite's. */
function contentHash(content: string): string {
  return createHash('sha256').update(content).digest('base64url').slice(0, 8);
}

/**
 * Vite plugin applying `lowerForLegacyEngines` to generated CSS.
 *
 * It acts on **output**, never sources: component authors need remember nothing
 * and no Tailwind class is forbidden. In return it runs only during builds —
 * under `pnpm dev`, an old browser still sees the unlowered stylesheet. This has
 * no production impact where the server serves only `dist`, but matters before
 * concluding that a fix did not work.
 *
 * `generateBundle` is the only hook seeing the Tailwind stylesheet: the one from
 * `@tailwindcss/vite` does not yet exist during `transform`, which would catch
 * only the three-line source.
 *
 * **Hence renaming.** Rollup has already hashed the asset name when this hook
 * runs, so two different contents would share one name. Assets are served as
 * `immutable, max-age=31536000`, so a returning visitor would keep the unlowered
 * stylesheet for a year — the fix would never reach its target device. Rehash
 * from final content and rewrite references. The service worker adapts by reading
 * live names from the served shell.
 */
export function legacyCss(): Plugin {
  return {
    name: 'lukarn-legacy-css',
    apply: 'build',
    // Run last: `index.html` must already be in the bundle so its stylesheet
    // reference can be rewritten with the new name.
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const [name, asset] of Object.entries(bundle)) {
        if (asset.type !== 'asset' || !name.endsWith('.css')) continue;

        const css = typeof asset.source === 'string' ? asset.source : asset.source.toString();
        const lowered = lowerForLegacyEngines(css, name);

        const problems = findUnloweredDeclarations(lowered);
        if (problems.length > 0) {
          this.error(
            `${name}: ${problems.length} declaration(s) outside the targeted engine's reach.\n` +
              problems.map((p) => `  - ${p}`).join('\n'),
          );
        }

        asset.source = lowered;

        const renamed = name.replace(/-[\w-]{8}\.css$/, `-${contentHash(lowered)}.css`);
        if (renamed === name) continue;

        delete bundle[name];
        asset.fileName = renamed;
        bundle[renamed] = asset;

        for (const other of Object.values(bundle)) {
          if (other === asset) continue;
          if (other.type === 'chunk') other.code = other.code.split(name).join(renamed);
          else if (typeof other.source === 'string')
            other.source = other.source.split(name).join(renamed);
        }
      }
    },
  };
}
