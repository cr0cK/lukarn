import { Slot } from '@radix-ui/react-slot';
import {
  Children,
  cloneElement,
  createContext,
  forwardRef,
  Fragment,
  type HTMLAttributes,
  isValidElement,
  memo,
  type ReactElement,
  type ReactNode,
  use,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/cn';
import { Label, type LabelProps } from './label';

interface FieldMetaValue {
  controlId: string;
  descriptionId: string;
  errorId: string;
  resolvedDescriptionIds: Map<string, string>;
  resolvedErrorIds: Map<string, string>;
  error: string | null | undefined;
}

interface FieldControlValue {
  controlId: string;
  hasError: boolean;
  activeDescriptionId: string | null;
  activeErrorId: string | null;
}

interface DescriptionSlotRegistration {
  requestedId: string | null;
  active: boolean;
}

interface ErrorSlotRegistration {
  requestedId: string | null;
  active: boolean;
  hasInline: boolean;
}

interface FieldActionsValue {
  setControlIdOverride: (id: string | undefined) => void;
  registerDescription: (
    slotId: string,
    requestedId: string | null | undefined,
    active: boolean,
  ) => void;
  registerError: (
    slotId: string,
    requestedId: string | null | undefined,
    active: boolean,
    hasInline: boolean,
  ) => void;
}

const FieldMetaContext = createContext<FieldMetaValue | null>(null);
const FieldControlContext = createContext<FieldControlValue | null>(null);
const FieldActionsContext = createContext<FieldActionsValue | null>(null);

function useFieldMeta(component: string): FieldMetaValue {
  const ctx = useContext(FieldMetaContext);
  if (!ctx) {
    throw new Error(`${component} must be rendered inside <Field>`);
  }
  return ctx;
}

function useFieldControl(component: string): FieldControlValue {
  const ctx = useContext(FieldControlContext);
  if (!ctx) {
    throw new Error(`${component} must be rendered inside <Field>`);
  }
  return ctx;
}

function useFieldActions(component: string): FieldActionsValue {
  const ctx = useContext(FieldActionsContext);
  if (!ctx) {
    throw new Error(`${component} must be rendered inside <Field>`);
  }
  return ctx;
}

/** Props accepted by the UIS `Field` container. */
export interface FieldProps extends HTMLAttributes<HTMLDivElement> {
  /** Optional explicit control ID; overridden if the slotted control or `FieldControl` supplies its own `id`. */
  id?: string;
  /** Validation error message displayed by `<FieldError />` and wired to `aria-invalid`. */
  error?: string | null;
}

interface SlotRegistrationEntry {
  requestedId: string | null;
  active: boolean;
}

function resolveRegisteredIds(
  registry: Map<string, SlotRegistrationEntry>,
  defaultBaseId: string,
  reservedIds?: ReadonlySet<string>,
): { resolvedIds: Map<string, string>; joined: string | null } {
  const used = new Set<string>(reservedIds);
  const resolvedIds = new Map<string, string>();
  for (const [slotId, entry] of registry) {
    if (entry.requestedId) {
      used.add(entry.requestedId);
      resolvedIds.set(slotId, entry.requestedId);
    }
  }
  let suffix = 2;
  for (const [slotId, entry] of registry) {
    if (entry.requestedId) continue;
    let candidate = defaultBaseId;
    while (used.has(candidate)) {
      candidate = `${defaultBaseId}-${suffix++}`;
    }
    used.add(candidate);
    resolvedIds.set(slotId, candidate);
  }
  const ordered: string[] = [];
  for (const [slotId, entry] of registry) {
    if (!entry.active) continue;
    const resolved = resolvedIds.get(slotId);
    if (resolved && !ordered.includes(resolved)) ordered.push(resolved);
  }
  return { resolvedIds, joined: ordered.length > 0 ? ordered.join(' ') : null };
}

/** Composable form field wrapper coordinating label association, hint/error descriptions, and invalid state. */
export function Field({ id, error, className, children, ...props }: FieldProps): ReactElement {
  const generatedId = useId();
  const [controlIdOverride, setControlIdOverride] = useState<string | undefined>(undefined);
  const [descriptionRegistry, setDescriptionRegistry] = useState<
    Map<string, DescriptionSlotRegistration>
  >(() => new Map());
  const [errorRegistry, setErrorRegistry] = useState<Map<string, ErrorSlotRegistration>>(
    () => new Map(),
  );

  const controlId = controlIdOverride ?? id ?? generatedId;
  const descriptionId = `${generatedId}-description`;
  const errorId = `${generatedId}-error`;
  const hasInlineError = useMemo(() => {
    for (const entry of errorRegistry.values()) {
      if (entry.active && entry.hasInline) return true;
    }
    return false;
  }, [errorRegistry]);
  const hasError = (typeof error === 'string' && error.trim().length > 0) || hasInlineError;
  const explicitErrorIds = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of errorRegistry.values()) {
      if (entry.requestedId) ids.add(entry.requestedId);
    }
    return ids;
  }, [errorRegistry]);
  const { resolvedIds: resolvedDescriptionIds, joined: activeDescriptionId } = useMemo(
    () => resolveRegisteredIds(descriptionRegistry, descriptionId, explicitErrorIds),
    [descriptionRegistry, descriptionId, explicitErrorIds],
  );
  const resolvedDescriptionSet = useMemo(
    () => new Set(resolvedDescriptionIds.values()),
    [resolvedDescriptionIds],
  );
  const { resolvedIds: resolvedErrorIds, joined: registeredErrorIds } = useMemo(
    () => resolveRegisteredIds(errorRegistry, errorId, resolvedDescriptionSet),
    [errorRegistry, errorId, resolvedDescriptionSet],
  );
  const activeErrorId = hasError ? registeredErrorIds : null;

  const meta = useMemo<FieldMetaValue>(
    () => ({
      controlId,
      descriptionId,
      errorId,
      resolvedDescriptionIds,
      resolvedErrorIds,
      error,
    }),
    [controlId, descriptionId, errorId, resolvedDescriptionIds, resolvedErrorIds, error],
  );

  const control = useMemo<FieldControlValue>(
    () => ({ controlId, hasError, activeDescriptionId, activeErrorId }),
    [controlId, hasError, activeDescriptionId, activeErrorId],
  );

  // Kept in a separate context with empty deps so child registration `useLayoutEffect`s
  // never re-trigger cleanup when field state updates.
  const actions = useMemo<FieldActionsValue>(
    () => ({
      setControlIdOverride,
      registerDescription: (slotId, requestedId, active) => {
        setDescriptionRegistry((prev) => {
          const existing = prev.get(slotId);
          if (requestedId === undefined) {
            if (!existing) return prev;
            const next = new Map(prev);
            next.delete(slotId);
            return next;
          }
          if (existing && existing.requestedId === requestedId && existing.active === active) {
            return prev;
          }
          const next = new Map(prev);
          next.set(slotId, { requestedId, active });
          return next;
        });
      },
      registerError: (slotId, requestedId, active, hasInline) => {
        setErrorRegistry((prev) => {
          const existing = prev.get(slotId);
          if (requestedId === undefined) {
            if (!existing) return prev;
            const next = new Map(prev);
            next.delete(slotId);
            return next;
          }
          if (
            existing &&
            existing.requestedId === requestedId &&
            existing.active === active &&
            existing.hasInline === hasInline
          ) {
            return prev;
          }
          const next = new Map(prev);
          next.set(slotId, { requestedId, active, hasInline });
          return next;
        });
      },
    }),
    [],
  );

  return (
    <FieldActionsContext.Provider value={actions}>
      <FieldMetaContext.Provider value={meta}>
        <FieldControlContext.Provider value={control}>
          <div data-slot="field" className={cn('grid gap-1.5', className)} {...props}>
            {children}
          </div>
        </FieldControlContext.Provider>
      </FieldMetaContext.Provider>
    </FieldActionsContext.Provider>
  );
}

/** Props accepted by `FieldLabel`. */
export type FieldLabelProps = LabelProps;

/** Label bound automatically to its enclosing `Field` control via `htmlFor`. */
export const FieldLabel = forwardRef<HTMLLabelElement, FieldLabelProps>(function FieldLabel(
  { htmlFor, ...props },
  ref,
): ReactElement {
  const ctx = useFieldMeta('FieldLabel');
  return <Label ref={ref} htmlFor={htmlFor ?? ctx.controlId} {...props} />;
});

/** Props accepted by `FieldControl`. */
export interface FieldControlProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
}

interface SlottableControlProps {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: HTMLAttributes<HTMLElement>['aria-invalid'];
}

function mergeDescribedBy(...values: Array<string | null | undefined>): string | undefined {
  const seen = new Set<string>();
  for (const entry of values) {
    if (!entry) continue;
    for (const token of entry.split(/[ \t\n\f\r]+/)) {
      if (token) seen.add(token);
    }
  }
  return seen.size > 0 ? [...seen].join(' ') : undefined;
}

/**
 * Attaches `id`, `aria-invalid`, and merged `aria-describedby` directly onto the single
 * focusable control element (`<input>`, `<textarea>`, `PasswordInput`, or `SelectTrigger`).
 */
export const FieldControl = forwardRef<HTMLElement, FieldControlProps>(function FieldControl(
  { children, id, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalidProp, ...props },
  ref,
): ReactElement {
  const ctx = useFieldControl('FieldControl');
  const actions = useFieldActions('FieldControl');
  const singleChild = Children.only(children);
  const childProps = isValidElement<SlottableControlProps>(singleChild)
    ? singleChild.props
    : undefined;
  const ownId = id ?? childProps?.id;

  useLayoutEffect(() => {
    actions.setControlIdOverride(ownId);
    return () => actions.setControlIdOverride(undefined);
  }, [ownId, actions]);

  const controlId = ownId ?? ctx.controlId;
  const mergedDescribedBy = mergeDescribedBy(
    ariaDescribedBy,
    childProps?.['aria-describedby'],
    ctx.activeErrorId,
    ctx.activeDescriptionId,
  );
  // Enclosing `Field` error always takes precedence over a child's `aria-invalid={false}`.
  const ariaInvalid = ctx.hasError ? true : (ariaInvalidProp ?? childProps?.['aria-invalid']);

  const slottedChild = isValidElement<SlottableControlProps>(singleChild)
    ? cloneElement(singleChild, {
        id: controlId,
        'aria-describedby': mergedDescribedBy,
        'aria-invalid': ariaInvalid,
      })
    : singleChild;

  return (
    <Slot
      ref={ref}
      id={controlId}
      aria-describedby={mergedDescribedBy}
      aria-invalid={ariaInvalid}
      {...props}
    >
      {slottedChild}
    </Slot>
  );
});
FieldControl.displayName = 'FieldControl';

/** Props accepted by `FieldDescription`. */
export type FieldDescriptionProps = HTMLAttributes<HTMLElement>;

type StyleCache = Map<Element, CSSStyleDeclaration | null>;

function getCachedComputedStyle(el: Element, styleCache?: StyleCache): CSSStyleDeclaration | null {
  if (styleCache) {
    const cached = styleCache.get(el);
    if (cached !== undefined) return cached;
  }
  const computed =
    el.isConnected && typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
  styleCache?.set(el, computed);
  return computed;
}

interface RelationalTrigger {
  isHas: boolean;
  lhsMatchSelectors: string[];
  lhsHasOpenSelector: boolean;
  lhsClassNames: Set<string>;
  lhsIds: Set<string>;
  rhsMatchSelector: string | null;
  watchedAttributes: Set<string>;
  watchesClasses: boolean;
  watchesIds: boolean;
  hasInputStatePseudo: boolean;
  hasFocusStatePseudo: boolean;
  hasFocusWithinPseudo: boolean;
  hasHoverStatePseudo: boolean;
  hasToggleStatePseudo: boolean;
}

interface AncestorInteractiveTrigger {
  kind: 'hover' | 'focus';
  ancestorSelector: string | null;
  rhsMatchSelector: string | null;
}

interface ExternalCssInfo {
  hasCrossOrigin: boolean;
  hasHasSelector: boolean;
  hasSiblingSelector: boolean;
  hasPositionalSelector: boolean;
  hasHiddenClassRule: boolean;
  triggers: RelationalTrigger[];
  ancestorTriggers: AncestorInteractiveTrigger[];
}

const POSITIONAL_PSEUDO_PATTERN =
  /:(?:first-child|last-child|only-child|nth-child|nth-last-child|first-of-type|last-of-type|only-of-type|nth-of-type|nth-last-of-type|empty)(?![a-zA-Z0-9_-])/i;

const PSEUDO_TO_ATTRS: Record<string, string[]> = {
  disabled: ['disabled'],
  enabled: ['disabled'],
  required: ['required'],
  optional: ['required'],
  checked: ['checked'],
  'read-only': ['readonly', 'contenteditable'],
  'read-write': ['readonly', 'contenteditable'],
  open: ['open'],
  'popover-open': ['popover'],
};

const DYNAMIC_PSEUDO_AT_START =
  /^:(?:placeholder-shown|focus-visible|focus-within|user-invalid|out-of-range|popover-open|indeterminate|read-write|user-valid|read-only|in-range|disabled|required|optional|checked|enabled|default|invalid|blank|empty|valid|focus|open|hover|active|target)(?![a-zA-Z0-9_-])/i;

function advancePastCssEscape(str: string, backslashIdx: number): number {
  let i = backslashIdx + 1;
  if (i >= str.length) return backslashIdx;
  if (/[0-9a-fA-F]/.test(str[i]!)) {
    let hexCount = 0;
    while (i < str.length && hexCount < 6 && /[0-9a-fA-F]/.test(str[i]!)) {
      i++;
      hexCount++;
    }
    // CSS syntax consumes a single optional whitespace terminator after a hex escape.
    if (
      i < str.length &&
      (str[i] === ' ' || str[i] === '\t' || str[i] === '\n' || str[i] === '\r' || str[i] === '\f')
    ) {
      i++;
    }
    return i - 1;
  }
  return i;
}

function hasUnescapedPseudo(str: string, pseudoPatternAtStart: RegExp): boolean {
  let bracketDepth = 0;
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '\\') {
      i = advancePastCssEscape(str, i);
      continue;
    }
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '[') bracketDepth++;
    else if (ch === ']' && bracketDepth > 0) bracketDepth--;
    else if (bracketDepth === 0 && ch === ':' && pseudoPatternAtStart.test(str.slice(i))) {
      return true;
    }
  }
  return false;
}

function extractCompoundBeforeOp(part: string): string {
  // Walk right-to-left outside (...) and [...] to extract the subject compound before `~` or `+`.
  const trimmed = part.trim();
  let depth = 0;
  for (let i = trimmed.length - 1; i >= 0; i--) {
    const ch = trimmed[i];
    if (ch === ')' || ch === ']') depth++;
    else if ((ch === '(' || ch === '[') && depth > 0) depth--;
    else if (depth === 0 && (ch === ' ' || ch === '>' || ch === '\t' || ch === '\n')) {
      return trimmed.slice(i + 1).trim();
    }
  }
  return trimmed;
}

function extractCompoundsFromSelector(part: string): string[] {
  const trimmed = part.trim();
  if (!trimmed) return [];
  const compounds: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
    else if (
      depth === 0 &&
      (ch === '~' || ch === '+' || ch === '>' || ch === ' ' || ch === '\t' || ch === '\n')
    ) {
      const slice = trimmed.slice(start, i).trim();
      if (slice) compounds.push(slice);
      start = i + 1;
    }
  }
  const tail = trimmed.slice(start).trim();
  if (tail) compounds.push(tail);
  return compounds;
}

function stripEmptyFunctionalPseudos(selector: string): string {
  let current = selector;
  while (true) {
    let out = '';
    let bracketDepth = 0;
    let quote: '"' | "'" | null = null;
    let changed = false;
    for (let i = 0; i < current.length; i++) {
      const ch = current[i]!;
      if (ch === '\\') {
        const end = advancePastCssEscape(current, i);
        out += current.slice(i, end + 1);
        i = end;
        continue;
      }
      if (quote !== null) {
        out += ch;
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        out += ch;
        continue;
      }
      if (ch === '[') {
        bracketDepth++;
        out += ch;
        continue;
      }
      if (ch === ']' && bracketDepth > 0) {
        bracketDepth--;
        out += ch;
        continue;
      }
      if (bracketDepth === 0 && ch === ':') {
        const emptyMatch = /^:(?:not|where|is)\(\s*\)/i.exec(current.slice(i));
        if (emptyMatch) {
          i += emptyMatch[0].length - 1;
          changed = true;
          continue;
        }
      }
      out += ch;
    }
    if (!changed) return out;
    current = out;
  }
}

function splitTopLevelCommas(selectorText: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: '"' | "'" | null = null;
  let start = 0;
  for (let i = 0; i < selectorText.length; i++) {
    const ch = selectorText[i];
    if (ch === '\\') {
      i = advancePastCssEscape(selectorText, i);
      continue;
    }
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(selectorText.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(selectorText.slice(start));
  return parts;
}

function stripDynamicConditionsDetailed(
  compound: string,
  stripAllAttrs: boolean,
): { selector: string | null; strippedCondition: boolean } {
  let cleaned = '';
  let bracketDepth = 0;
  let quote: '"' | "'" | null = null;
  let strippedCondition = false;
  const keepCurrent = () => !(bracketDepth > 0 && stripAllAttrs);
  for (let i = 0; i < compound.length; i++) {
    const ch = compound[i]!;
    if (ch === '\\') {
      const end = advancePastCssEscape(compound, i);
      const rawEsc = compound.slice(i, end + 1);
      if (keepCurrent()) {
        if (quote === null && bracketDepth === 0) {
          const hexMatch = /^\\([0-9a-fA-F]{1,6})[ \t\n\r\f]?$/.exec(rawEsc);
          if (hexMatch) {
            const cp = Number.parseInt(hexMatch[1]!, 16);
            if (cp > 0 && cp <= 0x10ffff) {
              const decoded = String.fromCodePoint(cp);
              if (/^[a-zA-Z_-\u0080-\uFFFF]$/.test(decoded)) {
                cleaned += decoded;
                i = end;
                continue;
              }
              if (cp >= 0x21 && cp <= 0x7e && !/^[0-9]$/.test(decoded)) {
                cleaned += `\\${decoded}`;
                i = end;
                continue;
              }
            }
          }
        }
        cleaned += rawEsc;
      } else {
        strippedCondition = true;
      }
      i = end;
      continue;
    }
    if (quote !== null) {
      if (keepCurrent()) cleaned += ch;
      else strippedCondition = true;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      if (keepCurrent()) cleaned += ch;
      else strippedCondition = true;
      continue;
    }
    if (ch === '[') {
      bracketDepth++;
      if (!stripAllAttrs) cleaned += ch;
      else strippedCondition = true;
      continue;
    }
    if (ch === ']' && bracketDepth > 0) {
      bracketDepth--;
      if (!stripAllAttrs) cleaned += ch;
      else strippedCondition = true;
      continue;
    }
    if (bracketDepth > 0) {
      if (!stripAllAttrs) cleaned += ch;
      else strippedCondition = true;
      continue;
    }
    if (ch === ':') {
      const rest = compound.slice(i);
      const fnMatch = /^:(is|where|not)\(/i.exec(rest);
      if (fnMatch) {
        const fnName = fnMatch[1]!;
        const openIdx = i + fnMatch[0].length - 1;
        const { arg, nextIdx } = extractBalancedGroupArg(compound, openIdx);
        const branches = splitTopLevelCommas(arg).map((b) => b.trim());
        const results = branches.map((b) => stripDynamicConditionsDetailed(b, stripAllAttrs));
        if (results.some((r) => r.strippedCondition)) {
          strippedCondition = true;
        }
        if (fnName.toLowerCase() === 'not') {
          // Dropping any condition inside `:not(...)` would tighten negation, so relax the wrapper away.
          if (results.some((r) => r.strippedCondition || r.selector === null)) {
            strippedCondition = true;
            i = nextIdx - 1;
            continue;
          }
          cleaned += `:${fnName}(${results.map((r) => r.selector!).join(', ')})`;
          i = nextIdx - 1;
          continue;
        }
        if (results.some((r) => r.selector === null)) {
          strippedCondition = true;
          i = nextIdx - 1;
          continue;
        }
        cleaned += `:${fnName}(${results.map((r) => r.selector!).join(', ')})`;
        i = nextIdx - 1;
        continue;
      }
      const m = DYNAMIC_PSEUDO_AT_START.exec(rest);
      if (m) {
        strippedCondition = true;
        i += m[0].length - 1;
        continue;
      }
    }
    cleaned += ch;
  }
  const stripped = stripEmptyFunctionalPseudos(cleaned).trim();
  return { selector: stripped || null, strippedCondition };
}

function stripDynamicConditionsForMatching(
  compound: string,
  stripAllAttrs: boolean,
): string | null {
  return stripDynamicConditionsDetailed(compound, stripAllAttrs).selector;
}

function unescapeCssIdentifier(ident: string): string {
  return ident
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_whole, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/\\(.)/g, '$1');
}

function collectRelationalTriggerText(selectorText: string, info: ExternalCssInfo): void {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selectorText.length; i++) {
    const ch = selectorText[i];
    if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(selectorText.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(selectorText.slice(start));

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const hasHas = part.includes(':has(');
    const lastSiblingOp = Math.max(part.lastIndexOf('~'), part.lastIndexOf('+'));
    const hasSibling = lastSiblingOp !== -1;
    if (!hasHas && !hasSibling) continue;
    if (hasHas) info.hasHasSelector = true;
    if (hasSibling) info.hasSiblingSelector = true;

    const lhsAll = hasHas ? part : part.slice(0, lastSiblingOp);
    const rhsAll = hasHas
      ? part.slice(0, part.indexOf(':has(')).trim()
      : part.slice(lastSiblingOp + 1);
    const rhsLeafRaw = rhsAll ? extractCompoundBeforeOp(rhsAll) : '';

    const watchedAttributes = new Set<string>();
    let attrMatch: RegExpExecArray | null;
    const attrPattern = /\[([a-zA-Z_][a-zA-Z0-9_-]*)/g;
    while ((attrMatch = attrPattern.exec(lhsAll)) !== null) {
      const attrName = attrMatch[1];
      if (attrName) watchedAttributes.add(attrName.toLowerCase());
    }
    let pseudoMatch: RegExpExecArray | null;
    const pseudoPattern = /:([a-zA-Z-]+)/g;
    while ((pseudoMatch = pseudoPattern.exec(lhsAll)) !== null) {
      const pName = pseudoMatch[1]?.toLowerCase();
      const mappedAttrs = pName ? PSEUDO_TO_ATTRS[pName] : undefined;
      if (mappedAttrs) {
        for (const a of mappedAttrs) watchedAttributes.add(a);
      }
    }

    const lhsClassNames = new Set<string>();
    let clsMatch: RegExpExecArray | null;
    const clsPattern =
      /(?:^|[^\\])\.((?:[a-zA-Z0-9_-]|[\u0080-\u{10FFFF}]|\\(?:[0-9a-fA-F]{1,6}\s?|.))+)/gu;
    while ((clsMatch = clsPattern.exec(lhsAll)) !== null) {
      if (clsMatch[1]) lhsClassNames.add(unescapeCssIdentifier(clsMatch[1]));
    }
    const lhsIds = new Set<string>();
    let idMatch: RegExpExecArray | null;
    const idPattern =
      /(?:^|[^\\])#((?:[a-zA-Z0-9_-]|[\u0080-\u{10FFFF}]|\\(?:[0-9a-fA-F]{1,6}\s?|.))+)/gu;
    while ((idMatch = idPattern.exec(lhsAll)) !== null) {
      if (idMatch[1]) lhsIds.add(unescapeCssIdentifier(idMatch[1]));
    }

    const lhsCompounds = hasHas ? [] : extractCompoundsFromSelector(lhsAll);
    const lhsMatchSelectors: string[] = [];
    let lhsHasOpenSelector = false;
    for (const compound of lhsCompounds) {
      const stripped = stripDynamicConditionsForMatching(compound, true);
      if (!stripped) {
        lhsHasOpenSelector = true;
        break;
      }
      lhsMatchSelectors.push(stripped);
    }

    const trigger: RelationalTrigger = {
      isHas: hasHas,
      lhsMatchSelectors,
      lhsHasOpenSelector,
      lhsClassNames,
      lhsIds,
      rhsMatchSelector: rhsLeafRaw ? stripDynamicConditionsForMatching(rhsLeafRaw, false) : null,
      watchedAttributes,
      watchesClasses: lhsClassNames.size > 0,
      watchesIds: lhsIds.size > 0,
      hasInputStatePseudo:
        /:(?:placeholder-shown|user-invalid|out-of-range|indeterminate|read-write|user-valid|read-only|in-range|disabled|required|optional|checked|enabled|default|invalid|blank|empty|valid)(?![a-zA-Z0-9_-])/i.test(
          lhsAll,
        ),
      hasFocusStatePseudo: /:(?:focus-visible|focus-within|focus|target)(?![a-zA-Z0-9_-])/i.test(
        lhsAll,
      ),
      hasFocusWithinPseudo: /:focus-within(?![a-zA-Z0-9_-])/i.test(lhsAll),
      hasHoverStatePseudo: /:hover(?![a-zA-Z0-9_-])/i.test(lhsAll),
      hasToggleStatePseudo:
        /:(?:popover-open|open)(?![a-zA-Z0-9_-])/i.test(lhsAll) || watchedAttributes.has('open'),
    };
    info.triggers.push(trigger);
  }
}

function splitTopLevelCompounds(selector: string): string[] {
  const compounds: string[] = [];
  let depth = 0;
  let quote: '"' | "'" | null = null;
  let tokenStart = -1;
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i]!;
    if (ch === '\\') {
      if (tokenStart === -1) tokenStart = i;
      i = advancePastCssEscape(selector, i);
      continue;
    }
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      if (tokenStart === -1) tokenStart = i;
      quote = ch;
    } else if (ch === '(' || ch === '[') {
      if (tokenStart === -1) tokenStart = i;
      depth++;
    } else if ((ch === ')' || ch === ']') && depth > 0) {
      depth--;
    } else if (
      depth === 0 &&
      (ch === ' ' || ch === '\t' || ch === '\n' || ch === '>' || ch === '+' || ch === '~')
    ) {
      if (tokenStart !== -1) {
        compounds.push(selector.slice(tokenStart, i));
        tokenStart = -1;
      }
    } else if (tokenStart === -1) {
      tokenStart = i;
    }
  }
  if (tokenStart !== -1) {
    compounds.push(selector.slice(tokenStart));
  }
  return compounds;
}

function extractBalancedGroupArg(
  compound: string,
  openParenIdx: number,
): { arg: string; nextIdx: number } {
  let depth = 0;
  let bracketDepth = 0;
  let quote: '"' | "'" | null = null;
  for (let i = openParenIdx; i < compound.length; i++) {
    const ch = compound[i];
    if (ch === '\\') {
      i = advancePastCssEscape(compound, i);
      continue;
    }
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '[') bracketDepth++;
    else if (ch === ']' && bracketDepth > 0) bracketDepth--;
    else if (bracketDepth === 0) {
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth === 0) {
          return { arg: compound.slice(openParenIdx + 1, i), nextIdx: i + 1 };
        }
      }
    }
  }
  return { arg: compound.slice(openParenIdx + 1), nextIdx: compound.length };
}

function findNextTopLevelOpenParen(compound: string, fromIdx: number): number {
  let bracketDepth = 0;
  let quote: '"' | "'" | null = null;
  for (let i = fromIdx; i < compound.length; i++) {
    const ch = compound[i];
    if (ch === '\\') {
      i = advancePastCssEscape(compound, i);
      continue;
    }
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '[') bracketDepth++;
    else if (ch === ']' && bracketDepth > 0) bracketDepth--;
    else if (bracketDepth === 0 && ch === '(') return i;
  }
  return -1;
}

const HOVER_PSEUDO_AT_START = /^:hover(?![a-zA-Z0-9_-])/i;
const FOCUS_WITHIN_PSEUDO_AT_START = /^:focus-within(?![a-zA-Z0-9_-])/i;
const INTERACTIVE_PSEUDO_AT_START = /^:(?:hover|focus-within)(?![a-zA-Z0-9_-])/i;

function stripInteractiveFunctionalWrappers(compound: string): string | null {
  let result = '';
  let bracketDepth = 0;
  let quote: '"' | "'" | null = null;
  let i = 0;
  while (i < compound.length) {
    const ch = compound[i]!;
    if (ch === '\\') {
      const end = advancePastCssEscape(compound, i);
      result += compound.slice(i, end + 1);
      i = end + 1;
      continue;
    }
    if (quote !== null) {
      result += ch;
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      result += ch;
      i++;
      continue;
    }
    if (ch === '[') {
      bracketDepth++;
      result += ch;
      i++;
      continue;
    }
    if (ch === ']' && bracketDepth > 0) {
      bracketDepth--;
      result += ch;
      i++;
      continue;
    }
    if (bracketDepth === 0 && ch === ':') {
      const rest = compound.slice(i);
      const fnMatch = /^:(?:is|where|not|has)\(/i.exec(rest);
      if (fnMatch) {
        const openIdx = i + fnMatch[0].length - 1;
        const { arg, nextIdx } = extractBalancedGroupArg(compound, openIdx);
        if (hasUnescapedPseudo(arg, INTERACTIVE_PSEUDO_AT_START)) {
          i = nextIdx;
          continue;
        }
      }
    }
    result += ch;
    i++;
  }
  return stripDynamicConditionsForMatching(result, false);
}

function collectAncestorInteractiveTriggers(
  selectorText: string,
  info: ExternalCssInfo,
  inheritedRhsSelector: string | null = null,
): void {
  const parts: string[] = [];
  let depth = 0;
  let quote: '"' | "'" | null = null;
  let start = 0;
  for (let i = 0; i < selectorText.length; i++) {
    const ch = selectorText[i];
    if (ch === '\\') {
      i = advancePastCssEscape(selectorText, i);
      continue;
    }
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(selectorText.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(selectorText.slice(start));

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const compounds = splitTopLevelCompounds(part);
    if (compounds.length === 0) continue;
    const leafCompound = compounds[compounds.length - 1]!;
    const strippedLeaf = stripInteractiveFunctionalWrappers(leafCompound);
    const rhsMatchSelector =
      strippedLeaf && strippedLeaf !== '*' ? strippedLeaf : inheritedRhsSelector;

    for (let i = 0; i < compounds.length - 1; i++) {
      const c = compounds[i]!;
      const ancestorSelector = stripInteractiveFunctionalWrappers(c);
      if (hasUnescapedPseudo(c, HOVER_PSEUDO_AT_START)) {
        info.ancestorTriggers.push({ kind: 'hover', ancestorSelector, rhsMatchSelector });
      }
      if (hasUnescapedPseudo(c, FOCUS_WITHIN_PSEUDO_AT_START)) {
        info.ancestorTriggers.push({ kind: 'focus', ancestorSelector, rhsMatchSelector });
      }
    }

    // Recurse into functional pseudo-classes (`:is()`, `:where()`, `:not()`, `:has()`)
    // that wrap descendant `:hover` / `:focus-within` ancestor chains inside a compound.
    for (let i = 0; i < compounds.length; i++) {
      const c = compounds[i]!;
      let cursor = 0;
      while (cursor < c.length) {
        const parenIdx = findNextTopLevelOpenParen(c, cursor);
        if (parenIdx === -1) break;
        const { arg, nextIdx } = extractBalancedGroupArg(c, parenIdx);
        cursor = nextIdx;
        if (hasUnescapedPseudo(arg, INTERACTIVE_PSEUDO_AT_START)) {
          collectAncestorInteractiveTriggers(arg, info, rhsMatchSelector);
        }
      }
    }
  }
}

function scanCssRules(rules: CSSRuleList, info: ExternalCssInfo): void {
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    if (!rule) continue;
    if (typeof (rule as CSSStyleRule).selectorText === 'string') {
      const selectorText = (rule as CSSStyleRule).selectorText;
      if (selectorText.includes('.hidden')) info.hasHiddenClassRule = true;
      if (POSITIONAL_PSEUDO_PATTERN.test(selectorText)) info.hasPositionalSelector = true;
      if (
        selectorText.includes('~') ||
        selectorText.includes('+') ||
        selectorText.includes(':has(')
      ) {
        collectRelationalTriggerText(selectorText, info);
      }
      if (/:(?:hover|focus-within)(?![a-zA-Z0-9_-])/i.test(selectorText)) {
        collectAncestorInteractiveTriggers(selectorText, info);
      }
    }
    if ('cssRules' in rule) {
      try {
        const nested = (rule as CSSGroupingRule).cssRules;
        if (nested) scanCssRules(nested, info);
      } catch {
        info.hasCrossOrigin = true;
      }
    }
  }
}

function inspectDocumentCss(doc: Document): ExternalCssInfo {
  const info: ExternalCssInfo = {
    hasCrossOrigin: false,
    hasHasSelector: false,
    hasSiblingSelector: false,
    hasPositionalSelector: false,
    hasHiddenClassRule: false,
    triggers: [],
    ancestorTriggers: [],
  };
  for (let i = 0; i < doc.styleSheets.length; i++) {
    try {
      const rules = doc.styleSheets[i]?.cssRules;
      if (rules) scanCssRules(rules, info);
    } catch {
      info.hasCrossOrigin = true;
    }
  }
  return info;
}

function isClosedDetailsElement(el: Element): boolean {
  return el.localName === 'details' && !el.hasAttribute('open');
}

function getClosedDetailsSummary(details: Element): Element | null {
  for (let child = details.firstElementChild; child; child = child.nextElementSibling) {
    if (child.localName === 'summary') return child;
  }
  return null;
}

function supportsContentVisibility(el: Element): boolean {
  const winCss =
    el.ownerDocument?.defaultView?.CSS ?? (typeof CSS !== 'undefined' ? CSS : undefined);
  return typeof winCss?.supports !== 'function' || winCss.supports('content-visibility', 'hidden');
}

function hasContentVisibilityHiddenStyle(el: Element, styleCache?: StyleCache): boolean {
  if (!supportsContentVisibility(el)) return false;
  const computed = getCachedComputedStyle(el, styleCache);
  if (computed) {
    return computed.getPropertyValue('content-visibility') === 'hidden';
  }
  const inlineStyle = 'style' in el ? (el as HTMLElement).style : undefined;
  return inlineStyle?.getPropertyValue?.('content-visibility') === 'hidden';
}

function areContentsSkippedByContentVisibility(el: Element, styleCache?: StyleCache): boolean {
  if (!hasContentVisibilityHiddenStyle(el, styleCache)) return false;
  const computedDisplay = getCachedComputedStyle(el, styleCache)?.display ?? '';
  const inlineDisplay = 'style' in el ? (el as HTMLElement).style?.display : undefined;
  const effectiveDisplay =
    computedDisplay || inlineDisplay || (BLOCK_ELEMENT_TAGS.has(el.localName) ? 'block' : 'inline');
  if (effectiveDisplay === 'contents') return false;
  // Plain non-replaced inline boxes still lay out and expose their text under `content-visibility: hidden`.
  if (
    effectiveDisplay === 'inline' &&
    el.localName !== 'svg' &&
    el.namespaceURI !== 'http://www.w3.org/2000/svg'
  ) {
    return false;
  }
  return true;
}

function isSubtreeCollapsed(
  el: Element,
  styleCache?: StyleCache,
  hasHiddenRule?: boolean,
): boolean {
  // Ignore temporary modal backdrop masking (`data-uis-hidden` / `data-aria-hidden`) so opening a
  // Select/Dialog does not collapse underlying field feedback or mutate attributes inside a loop.
  if (
    el.getAttribute('aria-hidden') === 'true' &&
    el.getAttribute('data-uis-hidden') !== 'true' &&
    el.getAttribute('data-aria-hidden') !== 'true'
  ) {
    return true;
  }
  const inlineDisplay = 'style' in el ? (el as HTMLElement).style?.display : undefined;
  const computed = getCachedComputedStyle(el, styleCache);
  if (computed) {
    const computedDisplay = computed.display;
    if (computedDisplay === 'none') return true;
    if (!computedDisplay && (el.hasAttribute('hidden') || inlineDisplay === 'none')) return true;
  } else if (el.hasAttribute('hidden') || inlineDisplay === 'none') {
    return true;
  }
  if (!inlineDisplay && el.classList.contains('hidden')) {
    const loadedHidden =
      hasHiddenRule ??
      (el.ownerDocument ? inspectDocumentCss(el.ownerDocument).hasHiddenClassRule : false);
    if (!loadedHidden) {
      const hasResponsiveDisplayOverride = Array.from(el.classList).some((cls) =>
        /:(?:inline|block|inline-block|flex|inline-flex|grid|contents|table|list-item)$/.test(cls),
      );
      if (!hasResponsiveDisplayOverride) return true;
    }
  }
  return false;
}

function isSelfInvisible(el: Element, styleCache?: StyleCache): boolean {
  const computed = getCachedComputedStyle(el, styleCache);
  if (computed) {
    const visibility = computed.visibility;
    if (visibility === 'hidden' || visibility === 'collapse') return true;
    if (visibility) return false;
  }
  const inlineVisibility = 'style' in el ? (el as HTMLElement).style?.visibility : undefined;
  return inlineVisibility === 'hidden' || inlineVisibility === 'collapse';
}

const CONCRETE_ARIA_ROLES = new Set([
  'alert',
  'alertdialog',
  'application',
  'article',
  'banner',
  'blockquote',
  'button',
  'caption',
  'cell',
  'checkbox',
  'code',
  'columnheader',
  'combobox',
  'complementary',
  'contentinfo',
  'definition',
  'deletion',
  'dialog',
  'directory',
  'document',
  'emphasis',
  'feed',
  'figure',
  'form',
  'generic',
  'graphics-document',
  'graphics-object',
  'graphics-symbol',
  'grid',
  'gridcell',
  'group',
  'heading',
  'img',
  'insertion',
  'link',
  'list',
  'listbox',
  'listitem',
  'log',
  'main',
  'mark',
  'marquee',
  'math',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'meter',
  'navigation',
  'none',
  'note',
  'option',
  'paragraph',
  'presentation',
  'progressbar',
  'radio',
  'radiogroup',
  'region',
  'row',
  'rowgroup',
  'rowheader',
  'scrollbar',
  'search',
  'searchbox',
  'separator',
  'slider',
  'spinbutton',
  'status',
  'strong',
  'subscript',
  'suggestion',
  'superscript',
  'switch',
  'tab',
  'table',
  'tablist',
  'tabpanel',
  'term',
  'textbox',
  'time',
  'timer',
  'toolbar',
  'tooltip',
  'tree',
  'treegrid',
  'treeitem',
]);

const GLOBAL_ARIA_ATTRS = new Set([
  'aria-atomic',
  'aria-busy',
  'aria-controls',
  'aria-current',
  'aria-describedby',
  'aria-description',
  'aria-details',
  'aria-disabled',
  'aria-dropeffect',
  'aria-errormessage',
  'aria-flowto',
  'aria-grabbed',
  'aria-haspopup',
  'aria-hidden',
  'aria-invalid',
  'aria-keyshortcuts',
  'aria-label',
  'aria-labelledby',
  'aria-live',
  'aria-owns',
  'aria-relevant',
  'aria-roledescription',
]);

function getEffectiveAriaRole(el: Element): string | null {
  const raw = el.getAttribute('role');
  if (!raw) return null;
  for (const token of raw.toLowerCase().split(/[ \t\n\f\r]+/)) {
    if (token && CONCRETE_ARIA_ROLES.has(token)) return token;
  }
  return null;
}

function isElementFocusableForRoleConflict(el: Element): boolean {
  if (el.hasAttribute('disabled')) return false;
  const tabIndexAttr = el.getAttribute('tabindex');
  if (tabIndexAttr !== null && /^-?\d+$/.test(tabIndexAttr.trim())) return true;
  if (
    el.localName === 'button' ||
    el.localName === 'input' ||
    el.localName === 'select' ||
    el.localName === 'textarea' ||
    el.localName === 'summary' ||
    el.localName === 'iframe' ||
    el.localName === 'details'
  ) {
    return true;
  }
  if ((el.localName === 'a' || el.localName === 'area') && el.hasAttribute('href')) return true;
  if ((el.localName === 'audio' || el.localName === 'video') && el.hasAttribute('controls')) {
    return true;
  }
  const contentEditable = el.getAttribute('contenteditable');
  return contentEditable !== null && contentEditable.toLowerCase() !== 'false';
}

function hasPresentationConflict(el: Element): boolean {
  if (isElementFocusableForRoleConflict(el)) return true;
  for (let i = 0; i < el.attributes.length; i++) {
    const name = el.attributes[i]?.name.toLowerCase();
    if (name && GLOBAL_ARIA_ATTRS.has(name)) return true;
  }
  return false;
}

function isPresentationalRole(el: Element): boolean {
  const role = getEffectiveAriaRole(el);
  if (role !== 'presentation' && role !== 'none') return false;
  return !hasPresentationConflict(el);
}

function hasImageAltLabel(el: Element): boolean {
  return (
    el.localName === 'img' && !isPresentationalRole(el) && Boolean(el.getAttribute('alt')?.trim())
  );
}

function hasSvgDirectTitle(svg: Element): boolean {
  if (svg.localName !== 'svg') return false;
  for (let child = svg.firstElementChild; child; child = child.nextElementSibling) {
    if (child.localName !== 'title') continue;
    if (child.hasAttribute('hidden') || child.getAttribute('aria-hidden') === 'true') {
      continue;
    }
    if (child.textContent?.trim()) return true;
  }
  return false;
}

function hasDirectTitleLabel(el: Element): boolean {
  if (isPresentationalRole(el)) return false;
  if (el.localName === 'img' && getEffectiveAriaRole(el) !== 'img') {
    const alt = el.getAttribute('alt');
    if (alt !== null && alt.trim() === '') return false;
  }
  return Boolean(el.getAttribute('title')?.trim());
}

function hasDirectAriaLabel(el: Element): boolean {
  // WAI-ARIA AccName 1.2 Step 2B stops nested `aria-labelledby` traversal inside `aria-describedby`,
  // so only direct `aria-label` (not `aria-labelledby`) contributes to the field control description.
  return Boolean(el.getAttribute('aria-label')?.trim());
}

function hasControlReachableElementLabel(el: Element, styleCache?: StyleCache): boolean {
  return (
    hasDirectAriaLabel(el) ||
    hasDirectTitleLabel(el) ||
    (!areContentsSkippedByContentVisibility(el, styleCache) && hasSvgDirectTitle(el)) ||
    hasImageAltLabel(el)
  );
}

function hasVisibleDomContent(
  root: Node,
  parentInvisible = false,
  styleCache: StyleCache = new Map(),
  hasHiddenRule?: boolean,
): boolean {
  const selfEl = root.nodeType === 1 ? (root as Element) : null;
  const hiddenRuleLoaded =
    hasHiddenRule ??
    (root.ownerDocument ? inspectDocumentCss(root.ownerDocument).hasHiddenClassRule : false);
  if (selfEl && areContentsSkippedByContentVisibility(selfEl, styleCache)) return false;
  if (selfEl && isClosedDetailsElement(selfEl)) {
    const summary = getClosedDetailsSummary(selfEl);
    if (!summary || isSubtreeCollapsed(summary, styleCache, hiddenRuleLoaded)) return false;
    const summaryInvisible = isSelfInvisible(summary, styleCache);
    if (!summaryInvisible && hasControlReachableElementLabel(summary, styleCache)) return true;
    return hasVisibleDomContent(summary, summaryInvisible, styleCache, hiddenRuleLoaded);
  }
  const currentInvisible = selfEl ? isSelfInvisible(selfEl, styleCache) : parentInvisible;
  for (let child = root.firstChild; child; child = child.nextSibling) {
    if (child.nodeType === 3) {
      if (!currentInvisible && (child.textContent?.trim().length ?? 0) > 0) return true;
    } else if (child.nodeType === 1) {
      const el = child as Element;
      if (el.localName === 'title' && el.closest('svg') !== null) continue;
      if (isSubtreeCollapsed(el, styleCache, hiddenRuleLoaded)) continue;
      const childInvisible = isSelfInvisible(el, styleCache);
      if (!childInvisible && hasControlReachableElementLabel(el, styleCache)) return true;
      if (hasVisibleDomContent(el, childInvisible, styleCache, hiddenRuleLoaded)) return true;
    }
  }
  return false;
}

function isContainerSubtreeCollapsed(
  containerEl: Element,
  styleCache: StyleCache,
  hasHiddenRule: boolean,
): boolean {
  for (let cur: Element | null = containerEl; cur; cur = cur.parentElement) {
    if (
      isSubtreeCollapsed(cur, styleCache, hasHiddenRule) ||
      areContentsSkippedByContentVisibility(cur, styleCache)
    ) {
      return true;
    }
    const parent = cur.parentElement;
    if (parent && isClosedDetailsElement(parent) && cur !== getClosedDetailsSummary(parent)) {
      return true;
    }
  }
  return false;
}

interface PresenceCoordinatorEntry {
  el: HTMLElement;
  measure: (hasHiddenRule: boolean) => void;
  active: boolean;
}

interface DocumentPresenceCoordinator {
  doc: Document;
  entries: Set<PresenceCoordinatorEntry>;
  observedTargets: WeakSet<Node>;
  pendingEntries: Set<PresenceCoordinatorEntry>;
  timer: ReturnType<typeof setTimeout> | undefined;
  destroyed: boolean;
  cssInfo: ExternalCssInfo | null;
  cssSignature: string;
  getCssInfo: () => ExternalCssInfo;
  syncEntry: (entry: PresenceCoordinatorEntry) => void;
  unregisterEntry: (entry: PresenceCoordinatorEntry) => void;
  runWithoutObserving: (fn: () => void) => void;
}

function computeStyleSheetsSignature(doc: Document): string {
  const sheets = doc.styleSheets;
  if (!sheets || sheets.length === 0) return '0';
  let sig = `${sheets.length}:`;
  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i];
    if (!sheet) continue;
    try {
      sig += `${sheet.cssRules.length},`;
    } catch {
      sig += 'x,';
    }
    const textLen = sheet.ownerNode?.textContent?.length;
    if (textLen !== undefined) sig += `${textLen};`;
  }
  return sig;
}

const DOCUMENT_COORDINATORS = new WeakMap<Document, DocumentPresenceCoordinator>();
const PRESENCE_STATE_EVENTS = [
  'change',
  'input',
  'toggle',
  'focusin',
  'focusout',
  'mouseover',
  'mouseout',
  'pointerover',
  'pointerout',
] as const;

function safeMatchesSelector(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    return true;
  }
}

function entryMatchesRhsLeaf(entryEl: Element, rhsSelector: string | null): boolean {
  if (!rhsSelector) return true;
  try {
    return (
      entryEl.matches(rhsSelector) ||
      entryEl.closest(rhsSelector) !== null ||
      entryEl.querySelector(rhsSelector) !== null
    );
  } catch {
    return true;
  }
}

function candidateMatchesRelationalTrigger(
  candidate: Element,
  trigger: RelationalTrigger,
  attributeName: string | null,
  oldValue?: string | null,
): boolean {
  if (trigger.lhsHasOpenSelector || trigger.lhsMatchSelectors.length === 0) return true;
  if (trigger.lhsMatchSelectors.some((sel) => safeMatchesSelector(candidate, sel))) return true;
  if (oldValue != null && attributeName !== null) {
    const attrLower = attributeName.toLowerCase();
    if (attrLower === 'class' && trigger.lhsClassNames.size > 0) {
      for (const token of oldValue.split(/[ \t\n\f\r]+/)) {
        if (token && trigger.lhsClassNames.has(token)) return true;
      }
    }
    if (attrLower === 'id' && trigger.lhsIds.has(oldValue)) {
      return true;
    }
  }
  return false;
}

function isNodeAffected(
  entry: PresenceCoordinatorEntry,
  target: Node,
  css: ExternalCssInfo,
  kind: 'input' | 'focus' | 'hover' | 'toggle' | 'mutation' | 'reset',
  attributeName: string | null,
  mutationType?: MutationRecordType,
  oldValue?: string | null,
  addedNodes?: NodeList,
): boolean {
  const fieldRoot = entry.el.closest('[data-slot="field"]') ?? entry.el;
  if (fieldRoot.contains(target)) {
    return true;
  }
  if (target.contains(fieldRoot)) {
    if (kind === 'mutation' && mutationType === 'childList') {
      if (target.nodeType === 1 && isClosedDetailsElement(target as Element)) {
        return true;
      }
      if (addedNodes) {
        for (let i = 0; i < addedNodes.length; i++) {
          const added = addedNodes[i];
          if (added && added.contains(fieldRoot)) {
            return true;
          }
        }
      }
      if (
        !css.hasCrossOrigin &&
        !css.hasHasSelector &&
        !css.hasSiblingSelector &&
        !css.hasPositionalSelector
      ) {
        return false;
      }
    }
    return true;
  }
  if (kind === 'reset') {
    if (
      typeof HTMLFormElement !== 'undefined' &&
      target instanceof HTMLFormElement &&
      (css.hasCrossOrigin || css.hasHasSelector || css.hasSiblingSelector)
    ) {
      const elements = target.elements;
      for (let i = 0; i < elements.length; i++) {
        const ctrl = elements[i];
        if (ctrl && isNodeAffected(entry, ctrl, css, 'input', null)) {
          return true;
        }
      }
    }
    return false;
  }
  if (css.hasCrossOrigin) {
    return true;
  }
  if (css.triggers.length === 0 && css.ancestorTriggers.length === 0) {
    return false;
  }
  const targetEl = target.nodeType === 1 ? (target as Element) : target.parentElement;
  if (!targetEl) return false;

  if ((kind === 'hover' || kind === 'focus') && css.ancestorTriggers.length > 0) {
    for (const ancestorTrigger of css.ancestorTriggers) {
      if (ancestorTrigger.kind !== kind) continue;
      if (!entryMatchesRhsLeaf(entry.el, ancestorTrigger.rhsMatchSelector)) continue;
      if (!ancestorTrigger.ancestorSelector) return true;
      for (let a = entry.el.parentElement; a; a = a.parentElement) {
        try {
          if (a.matches(ancestorTrigger.ancestorSelector)) {
            if (a === targetEl || a.contains(targetEl)) {
              return true;
            }
          }
        } catch {
          return true;
        }
      }
    }
  }

  // Locate the ancestor-or-self sibling inside the shared container with `fieldRoot`.
  let siblingCandidate: Element | null = targetEl;
  while (siblingCandidate && !siblingCandidate.parentNode?.contains(fieldRoot)) {
    siblingCandidate = siblingCandidate.parentElement;
  }
  const sharesDirectSibling = Boolean(targetEl.parentNode?.contains(fieldRoot));
  const targetFollowsField = Boolean(
    target.compareDocumentPosition(fieldRoot) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  const siblingFollowsField = Boolean(
    siblingCandidate &&
    !siblingCandidate.contains(fieldRoot) &&
    siblingCandidate.compareDocumentPosition(fieldRoot) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

  for (const trigger of css.triggers) {
    let matchedCandidate = targetEl;
    if (!trigger.isHas) {
      const canMatchViaFocusWithinOrHover =
        (kind === 'focus' && trigger.hasFocusWithinPseudo) ||
        (kind === 'hover' && trigger.hasHoverStatePseudo);
      if (canMatchViaFocusWithinOrHover && siblingCandidate) {
        if (!siblingFollowsField) continue;
        matchedCandidate = siblingCandidate;
      } else {
        if (!targetFollowsField || !sharesDirectSibling) continue;
      }
      if (!candidateMatchesRelationalTrigger(matchedCandidate, trigger, attributeName, oldValue)) {
        continue;
      }
      if (!entryMatchesRhsLeaf(entry.el, trigger.rhsMatchSelector)) {
        continue;
      }
    }
    if (kind === 'input') {
      if (trigger.hasInputStatePseudo) return true;
      continue;
    }
    if (kind === 'focus') {
      if (trigger.hasFocusStatePseudo) return true;
      continue;
    }
    if (kind === 'hover') {
      if (trigger.hasHoverStatePseudo) return true;
      continue;
    }
    if (kind === 'toggle') {
      if (trigger.hasToggleStatePseudo) return true;
      continue;
    }
    if (attributeName === null) {
      return true;
    }
    const attrLower = attributeName.toLowerCase();
    if (
      trigger.watchedAttributes.has(attrLower) ||
      (attrLower === 'class' && trigger.watchesClasses) ||
      (attrLower === 'id' && trigger.watchesIds)
    ) {
      return true;
    }
  }
  return false;
}

function getDocumentCoordinator(doc: Document): DocumentPresenceCoordinator {
  const existing = DOCUMENT_COORDINATORS.get(doc);
  if (existing && !existing.destroyed) return existing;

  const entries = new Set<PresenceCoordinatorEntry>();
  const observedTargets = new WeakSet<Node>();
  const pendingEntries = new Set<PresenceCoordinatorEntry>();
  const win = doc.defaultView;

  const coordinator: DocumentPresenceCoordinator = {
    doc,
    entries,
    observedTargets,
    pendingEntries,
    timer: undefined,
    destroyed: false,
    cssInfo: null,
    cssSignature: '',
    getCssInfo() {
      const nextSignature = computeStyleSheetsSignature(doc);
      if (!coordinator.cssInfo || coordinator.cssSignature !== nextSignature) {
        coordinator.cssSignature = nextSignature;
        coordinator.cssInfo = inspectDocumentCss(doc);
      }
      return coordinator.cssInfo;
    },
    syncEntry(entry) {
      // Flush any pre-layout-effect DOM mutations now so React's own commit attributes on `entry`
      // do not linger in the observer microtask queue after `measureImplRef.current` measures it.
      processMutations(observer.takeRecords(), entry);
      entries.add(entry);
      if (!observedTargets.has(entry.el)) {
        observedTargets.add(entry.el);
        observer.observe(entry.el, {
          childList: true,
          characterData: true,
          subtree: true,
          attributes: true,
        });
      }
    },
    runWithoutObserving(fn) {
      const pendingBefore = observer.takeRecords();
      try {
        fn();
      } finally {
        observer.takeRecords();
      }
      if (pendingBefore.length > 0) {
        queueMicrotask(() => {
          if (!coordinator.destroyed) processMutations(pendingBefore);
        });
      }
    },
    unregisterEntry(entry) {
      entries.delete(entry);
      pendingEntries.delete(entry);
      if (entries.size === 0) {
        destroy();
      }
    },
  };

  const scheduleDeferred = (affected: PresenceCoordinatorEntry[]) => {
    for (const entry of affected) {
      pendingEntries.add(entry);
    }
    if (pendingEntries.size === 0 || coordinator.timer !== undefined) return;
    coordinator.timer = setTimeout(() => {
      coordinator.timer = undefined;
      const batch = Array.from(pendingEntries);
      pendingEntries.clear();
      if (batch.length === 0) return;
      const css = coordinator.getCssInfo();
      for (const entry of batch) {
        if (entry.active && entry.el.isConnected) {
          entry.measure(css.hasHiddenClassRule);
        }
      }
    }, 0);
  };

  const measureAffected = (affected: PresenceCoordinatorEntry[], defer: boolean) => {
    if (affected.length === 0) return;
    const css = coordinator.getCssInfo();
    for (const entry of affected) {
      if (entry.active && entry.el.isConnected) {
        entry.measure(css.hasHiddenClassRule);
      }
    }
    if (defer) scheduleDeferred(affected);
  };

  const collectAffected = (
    target: Node,
    kind: 'input' | 'focus' | 'hover' | 'toggle' | 'mutation' | 'reset',
    attributeName: string | null,
    mutationType?: MutationRecordType,
    oldValue?: string | null,
    addedNodes?: NodeList,
  ): PresenceCoordinatorEntry[] => {
    const css = coordinator.getCssInfo();
    const affected: PresenceCoordinatorEntry[] = [];
    for (const entry of entries) {
      if (!entry.active || !entry.el.isConnected) continue;
      if (
        isNodeAffected(entry, target, css, kind, attributeName, mutationType, oldValue, addedNodes)
      ) {
        affected.push(entry);
      }
    }
    return affected;
  };

  const hasStylesheetNode = (nodes: NodeList): boolean => {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node || node.nodeType !== 1) continue;
      const elem = node as Element;
      if (
        elem.localName === 'style' ||
        (elem.localName === 'link' && /\bstylesheet\b/i.test(elem.getAttribute('rel') ?? ''))
      ) {
        return true;
      }
    }
    return false;
  };

  const processMutations = (
    mutations: MutationRecord[],
    excludeEntry?: PresenceCoordinatorEntry,
  ) => {
    if (mutations.length === 0) return;
    let invalidateAll = false;
    const affectedSet = new Set<PresenceCoordinatorEntry>();
    for (const mutation of mutations) {
      const target = mutation.target;
      const el = target.nodeType === 1 ? (target as Element) : target.parentElement;
      if (
        doc.head?.contains(target) ||
        el?.localName === 'style' ||
        (el?.localName === 'link' && /\bstylesheet\b/i.test(el.getAttribute('rel') ?? '')) ||
        hasStylesheetNode(mutation.addedNodes) ||
        hasStylesheetNode(mutation.removedNodes)
      ) {
        coordinator.cssInfo = null;
        invalidateAll = true;
        break;
      }
      for (const entry of collectAffected(
        target,
        'mutation',
        mutation.attributeName,
        mutation.type,
        mutation.oldValue,
        mutation.addedNodes,
      )) {
        if (entry !== excludeEntry) affectedSet.add(entry);
      }
    }
    if (invalidateAll) {
      const targets = excludeEntry
        ? Array.from(entries).filter((entry) => entry !== excludeEntry)
        : Array.from(entries);
      measureAffected(targets, false);
    } else if (affectedSet.size > 0) {
      measureAffected(Array.from(affectedSet), false);
    }
  };

  const observer = new MutationObserver((mutations) => {
    processMutations(mutations);
  });

  if (doc.documentElement) {
    observer.observe(doc.documentElement, {
      childList: true,
      attributes: true,
      attributeOldValue: true,
      subtree: true,
    });
  }
  if (doc.head) {
    observer.observe(doc.head, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
    });
  }

  const handleStateEvent = (event: Event) => {
    const target = event.target as Node | null;
    if (!target) return;
    const kind =
      event.type === 'focusin' || event.type === 'focusout'
        ? 'focus'
        : event.type === 'mouseover' ||
            event.type === 'mouseout' ||
            event.type === 'pointerover' ||
            event.type === 'pointerout'
          ? 'hover'
          : event.type === 'toggle'
            ? 'toggle'
            : 'input';
    measureAffected(collectAffected(target, kind, null), true);
  };

  const handleReset = (event: Event) => {
    const target = event.target as Node | null;
    if (!target) return;
    scheduleDeferred(collectAffected(target, 'reset', null));
  };

  const handleStylesheetSettled = (event: Event) => {
    const target = event.target as Element | null;
    if (!target || target.nodeType !== 1) return;
    if (
      target.localName === 'style' ||
      (target.localName === 'link' && /\bstylesheet\b/i.test(target.getAttribute('rel') ?? ''))
    ) {
      coordinator.cssInfo = null;
      measureAffected(Array.from(entries), false);
    }
  };

  const handleResize = () => {
    measureAffected(Array.from(entries), false);
  };

  for (const type of PRESENCE_STATE_EVENTS) {
    doc.addEventListener(type, handleStateEvent, true);
  }
  doc.addEventListener('reset', handleReset, true);
  doc.addEventListener('load', handleStylesheetSettled, true);
  doc.addEventListener('error', handleStylesheetSettled, true);
  win?.addEventListener('resize', handleResize);

  const destroy = () => {
    if (coordinator.destroyed) return;
    coordinator.destroyed = true;
    if (coordinator.timer !== undefined) {
      clearTimeout(coordinator.timer);
      coordinator.timer = undefined;
    }
    pendingEntries.clear();
    observer.disconnect();
    for (const type of PRESENCE_STATE_EVENTS) {
      doc.removeEventListener(type, handleStateEvent, true);
    }
    doc.removeEventListener('reset', handleReset, true);
    doc.removeEventListener('load', handleStylesheetSettled, true);
    doc.removeEventListener('error', handleStylesheetSettled, true);
    win?.removeEventListener('resize', handleResize);
    if (DOCUMENT_COORDINATORS.get(doc) === coordinator) {
      DOCUMENT_COORDINATORS.delete(doc);
    }
  };

  DOCUMENT_COORDINATORS.set(doc, coordinator);
  return coordinator;
}

interface FeedbackContainerPresenceOptions {
  active: boolean;
  hasStaticInline: boolean;
  hasInlineElement: boolean;
  hasFallback: boolean;
  ownHiddenProp: boolean;
  ownDisplayStyle: string;
  probeId: string;
  probeRole: string | undefined;
}

interface FeedbackContainerPresence {
  containerPresent: boolean;
  inlinePresent: boolean;
  reserveSlotId: boolean;
  containerRef: (node: HTMLElement | null) => void;
  inlineRef: (node: HTMLSpanElement | null) => void;
}

function useFeedbackContainerPresence({
  active,
  hasStaticInline,
  hasInlineElement,
  hasFallback,
  ownHiddenProp,
  ownDisplayStyle,
  probeId,
  probeRole,
}: FeedbackContainerPresenceOptions): FeedbackContainerPresence {
  const containerElRef = useRef<HTMLElement | null>(null);
  const inlineElRef = useRef<HTMLSpanElement | null>(null);
  const initialInline = hasStaticInline && !hasInlineElement;
  const initialContainer = !hasInlineElement && (hasStaticInline || hasFallback);
  const [presence, setPresence] = useState({
    inlinePresent: initialInline,
    containerPresent: initialContainer,
    reserveSlotId: initialContainer || hasFallback,
  });
  const measureImplRef = useRef<(hasHiddenRule?: boolean) => void>(() => {});
  const coordinatorEntryRef = useRef<PresenceCoordinatorEntry | null>(null);
  const activeCoordinatorRef = useRef<DocumentPresenceCoordinator | null>(null);
  const ownHideRef = useRef({
    applied: !initialContainer,
    ownHiddenProp,
    ownDisplayStyle,
    probeId,
    probeRole,
  });

  useEffect(() => {
    return () => {
      if (activeCoordinatorRef.current && coordinatorEntryRef.current) {
        activeCoordinatorRef.current.unregisterEntry(coordinatorEntryRef.current);
      }
      activeCoordinatorRef.current = null;
      coordinatorEntryRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    // Commit ref/measurement updates only in useLayoutEffect so aborted Suspense renders cannot overwrite them.
    ownHideRef.current = {
      applied: !presence.containerPresent,
      ownHiddenProp,
      ownDisplayStyle,
      probeId,
      probeRole,
    };
    measureImplRef.current = (hasHiddenRule?: boolean) => {
      const containerEl = containerElRef.current;
      if (!containerEl) return;
      let nextInline = false;
      let nextContainer = false;
      let nextReserveSlotId = false;

      const runProbe = () => {
        const hideState = ownHideRef.current;
        const hadHiddenAttr = containerEl.hasAttribute('hidden');
        const prevInlineDisplay = containerEl.style.display;
        const prevIdAttr = containerEl.getAttribute('id');
        const prevRoleAttr = containerEl.getAttribute('role');
        if (hideState.applied) {
          if (!hideState.ownHiddenProp) containerEl.removeAttribute('hidden');
          containerEl.style.display = hideState.ownDisplayStyle;
          if (prevIdAttr === null && hideState.probeId) {
            containerEl.setAttribute('id', hideState.probeId);
          }
          if (prevRoleAttr === null && hideState.probeRole) {
            containerEl.setAttribute('role', hideState.probeRole);
          }
        }

        const inlineEl = inlineElRef.current;
        const probeInlineElement = (
          parentInvisible: boolean,
          styleCache: StyleCache,
          hiddenRuleLoaded: boolean,
        ): boolean => {
          if (!inlineEl) return false;
          const inlineHadHidden = inlineEl.hasAttribute('hidden');
          const inlinePrevAriaHidden = inlineEl.getAttribute('aria-hidden');
          const inlinePrevClassName = inlineEl.className;
          if (inlineHadHidden) inlineEl.removeAttribute('hidden');
          if (inlinePrevAriaHidden !== null) inlineEl.removeAttribute('aria-hidden');
          inlineEl.className = 'contents';
          try {
            if (isSubtreeCollapsed(inlineEl, styleCache, hiddenRuleLoaded)) return false;
            return hasVisibleDomContent(inlineEl, parentInvisible, styleCache, hiddenRuleLoaded);
          } finally {
            if (inlineHadHidden) inlineEl.setAttribute('hidden', '');
            if (inlinePrevAriaHidden !== null)
              inlineEl.setAttribute('aria-hidden', inlinePrevAriaHidden);
            inlineEl.className = inlinePrevClassName;
          }
        };

        try {
          const styleCache: StyleCache = new Map();
          const hiddenRuleLoaded =
            hasHiddenRule ??
            (containerEl.ownerDocument
              ? inspectDocumentCss(containerEl.ownerDocument).hasHiddenClassRule
              : false);
          const containerCollapsed = isContainerSubtreeCollapsed(
            containerEl,
            styleCache,
            hiddenRuleLoaded,
          );
          if (!containerCollapsed) {
            const containerSelfInvisible = isSelfInvisible(containerEl, styleCache);
            if (hasStaticInline) {
              if (hasInlineElement) {
                nextInline = probeInlineElement(
                  containerSelfInvisible,
                  styleCache,
                  hiddenRuleLoaded,
                );
              } else {
                nextInline = hasVisibleDomContent(containerEl, false, styleCache, hiddenRuleLoaded);
              }
            }
            if (nextInline) {
              nextContainer = true;
            } else if (hasFallback) {
              nextContainer =
                !containerSelfInvisible ||
                hasVisibleDomContent(containerEl, false, styleCache, hiddenRuleLoaded);
            }
            const probeInlineWithoutContainerSlotTarget = (): boolean => {
              const savedId = containerEl.getAttribute('id');
              const savedRole = containerEl.getAttribute('role');
              const savedVis = containerEl.style.visibility;
              if (savedId !== null) containerEl.removeAttribute('id');
              if (savedRole !== null) containerEl.removeAttribute('role');
              containerEl.style.visibility = 'visible';
              try {
                return probeInlineElement(false, new Map(), hiddenRuleLoaded);
              } finally {
                if (savedId === null) containerEl.removeAttribute('id');
                else containerEl.setAttribute('id', savedId);
                if (savedRole === null) containerEl.removeAttribute('role');
                else containerEl.setAttribute('role', savedRole);
                containerEl.style.visibility = savedVis;
              }
            };

            if (nextContainer) {
              nextReserveSlotId = true;
            } else if (!hasInlineElement) {
              nextReserveSlotId = hasStaticInline || hasFallback;
            } else if (hasFallback) {
              nextReserveSlotId = true;
            } else if (hasStaticInline && inlineEl) {
              nextReserveSlotId = probeInlineWithoutContainerSlotTarget();
            }
          } else {
            if (!hasInlineElement && (hasStaticInline || hasFallback)) {
              nextReserveSlotId = true;
            } else if (hasFallback) {
              nextReserveSlotId = true;
            } else if (hasStaticInline && hasInlineElement && inlineEl) {
              const savedId = containerEl.getAttribute('id');
              const savedRole = containerEl.getAttribute('role');
              const savedVis = containerEl.style.visibility;
              if (savedId !== null) containerEl.removeAttribute('id');
              if (savedRole !== null) containerEl.removeAttribute('role');
              containerEl.style.visibility = 'visible';
              try {
                nextReserveSlotId = probeInlineElement(false, new Map(), hiddenRuleLoaded);
              } finally {
                if (savedId === null) containerEl.removeAttribute('id');
                else containerEl.setAttribute('id', savedId);
                if (savedRole === null) containerEl.removeAttribute('role');
                else containerEl.setAttribute('role', savedRole);
                containerEl.style.visibility = savedVis;
              }
            }
          }
        } finally {
          if (hideState.applied) {
            if (hadHiddenAttr) containerEl.setAttribute('hidden', '');
            containerEl.style.display = prevInlineDisplay;
            if (prevIdAttr === null) containerEl.removeAttribute('id');
            else containerEl.setAttribute('id', prevIdAttr);
            if (prevRoleAttr === null) containerEl.removeAttribute('role');
            else containerEl.setAttribute('role', prevRoleAttr);
          }
        }
      };

      const coord = activeCoordinatorRef.current;
      if (coord) {
        coord.runWithoutObserving(runProbe);
      } else {
        runProbe();
      }

      setPresence((prev) =>
        prev.inlinePresent === nextInline &&
        prev.containerPresent === nextContainer &&
        prev.reserveSlotId === nextReserveSlotId
          ? prev
          : {
              inlinePresent: nextInline,
              containerPresent: nextContainer,
              reserveSlotId: nextReserveSlotId,
            },
      );
    };
    const containerEl = containerElRef.current;
    if (!active || !containerEl || !containerEl.ownerDocument) {
      if (activeCoordinatorRef.current && coordinatorEntryRef.current) {
        activeCoordinatorRef.current.unregisterEntry(coordinatorEntryRef.current);
      }
      activeCoordinatorRef.current = null;
      coordinatorEntryRef.current = null;
      return;
    }
    const doc = containerEl.ownerDocument;
    let entry = coordinatorEntryRef.current;
    if (
      activeCoordinatorRef.current &&
      entry &&
      (entry.el !== containerEl || activeCoordinatorRef.current.doc !== doc)
    ) {
      activeCoordinatorRef.current.unregisterEntry(entry);
      activeCoordinatorRef.current = null;
      coordinatorEntryRef.current = null;
      entry = null;
    }
    const coordinator = getDocumentCoordinator(doc);
    if (!entry) {
      entry = {
        el: containerEl,
        active: true,
        measure(hasHiddenRule: boolean) {
          measureImplRef.current(hasHiddenRule);
        },
      };
      coordinatorEntryRef.current = entry;
    }
    entry.active = true;
    activeCoordinatorRef.current = coordinator;
    coordinator.syncEntry(entry);
    measureImplRef.current(coordinator.getCssInfo().hasHiddenClassRule);
  });

  const containerRef = useCallback((node: HTMLElement | null) => {
    containerElRef.current = node;
  }, []);
  const inlineRef = useCallback((node: HTMLSpanElement | null) => {
    inlineElRef.current = node;
  }, []);

  return {
    containerPresent: active && presence.containerPresent,
    inlinePresent: active && hasStaticInline && presence.inlinePresent,
    reserveSlotId: active && presence.reserveSlotId,
    containerRef,
    inlineRef,
  };
}

const BLOCK_ELEMENT_TAGS = new Set([
  'address',
  'article',
  'aside',
  'blockquote',
  'dd',
  'details',
  'dialog',
  'div',
  'dl',
  'dt',
  'fieldset',
  'figcaption',
  'figure',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hgroup',
  'hr',
  'li',
  'main',
  'nav',
  'ol',
  'p',
  'pre',
  'section',
  'table',
  'ul',
]);

function containsBlockElementNode(value: ReactNode): boolean {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    return false;
  }
  if (Array.isArray(value)) return value.some(containsBlockElementNode);
  if (isValidElement<{ children?: ReactNode }>(value)) {
    if (value.type !== Fragment && typeof value.type !== 'string') return true;
    if (typeof value.type === 'string' && BLOCK_ELEMENT_TAGS.has(value.type)) return true;
    return containsBlockElementNode(value.props.children);
  }
  return false;
}

function isFeedbackContainerExplicitlyHidden(props: HTMLAttributes<HTMLElement>): boolean {
  if (props.hidden) return true;
  if (props['aria-hidden'] === true || props['aria-hidden'] === 'true') return true;
  const disp = props.style?.display;
  const vis = props.style?.visibility;
  return disp === 'none' || vis === 'hidden' || vis === 'collapse';
}

/** Helper description linked to the field control via `aria-describedby`. */
export function FieldDescription(allProps: FieldDescriptionProps): ReactElement | null {
  const { id, className, style, hidden, children: _children, ...props } = allProps;
  const slotId = useId();
  const ctx = useFieldMeta('FieldDescription');
  const actions = useFieldActions('FieldDescription');
  const feedback = useFieldFeedbackChildren(allProps);
  const containerHidden = isFeedbackContainerExplicitlyHidden(allProps);
  const hasStaticContent = !containerHidden && feedback.kind !== 'empty';
  const hasElement = hasStaticContent && feedback.kind === 'dynamic';
  const effectiveId = id ?? ctx.resolvedDescriptionIds.get(slotId) ?? ctx.descriptionId;
  const presence = useFeedbackContainerPresence({
    active: hasStaticContent,
    hasStaticInline: hasStaticContent,
    hasInlineElement: hasElement,
    hasFallback: false,
    ownHiddenProp: Boolean(hidden),
    ownDisplayStyle: style?.display != null ? String(style.display) : '',
    probeId: effectiveId,
    probeRole: props.role,
  });
  const hasContent = !containerHidden && presence.containerPresent;
  const reserveId = !containerHidden && presence.reserveSlotId;

  useLayoutEffect(() => {
    actions.registerDescription(slotId, reserveId ? (id ?? null) : undefined, hasContent);
  }, [slotId, reserveId, hasContent, id, actions]);

  useLayoutEffect(() => {
    return () => actions.registerDescription(slotId, undefined, false);
  }, [slotId, actions]);

  if (!hasStaticContent) return null;

  const ContainerTag = containsBlockElementNode(feedback.node) ? 'div' : 'p';

  return (
    <ContainerTag
      ref={presence.containerRef}
      id={hasContent ? effectiveId : undefined}
      hidden={hidden || !hasContent}
      data-slot="field-description"
      className={cn('text-xs text-muted-foreground', className)}
      style={!hasContent ? { ...style, display: 'none' } : style}
      {...props}
    >
      {hasElement ? (
        <span
          ref={presence.inlineRef}
          data-field-inline=""
          hidden={!hasContent}
          aria-hidden={!hasContent || undefined}
          className={hasContent ? 'contents' : 'hidden'}
        >
          <MemoizedFeedbackSlot revision={feedback.revision}>{feedback.node}</MemoizedFeedbackSlot>
        </span>
      ) : (
        feedback.node
      )}
    </ContainerTag>
  );
}

/** Props accepted by `FieldError`. */
export type FieldErrorProps = HTMLAttributes<HTMLElement>;

interface NormalizedNode {
  hasContent: boolean;
  node: ReactNode;
}

type FeedbackClassification = 'empty' | 'text' | 'dynamic';

function classifyFeedbackNode(value: ReactNode): FeedbackClassification {
  if (value === null || value === undefined || typeof value === 'boolean' || value === '') {
    return 'empty';
  }
  if (typeof value === 'string') {
    return value.trim() === '' ? 'empty' : 'text';
  }
  if (typeof value === 'number') {
    return 'text';
  }
  if (Array.isArray(value)) {
    let hasText = false;
    for (const item of value) {
      const sub = classifyFeedbackNode(item);
      if (sub === 'dynamic') return 'dynamic';
      if (sub === 'text') hasText = true;
    }
    return hasText ? 'text' : 'empty';
  }
  if (isValidElement<{ children?: ReactNode }>(value)) {
    if (value.type === Fragment) {
      return classifyFeedbackNode(value.props.children);
    }
    return 'dynamic';
  }
  return 'dynamic';
}

const MemoizedFeedbackSlot = memo(
  function MemoizedFeedbackSlot({
    children,
  }: {
    revision: number;
    children: ReactNode;
  }): ReactElement {
    return <>{children}</>;
  },
  (prev, next) => prev.revision === next.revision,
);

interface FieldFeedbackState {
  kind: FeedbackClassification;
  node: ReactNode;
  revision: number;
}

function useFieldFeedbackChildren(allProps: { children?: ReactNode }): FieldFeedbackState {
  const hasCommittedRef = useRef(false);
  const committedPropsRef = useRef<object | undefined>(undefined);
  const committedStateRef = useRef<FieldFeedbackState | undefined>(undefined);
  const revisionRef = useRef(0);
  const pendingPropsRef = useRef<WeakMap<object, FieldFeedbackState> | undefined>(undefined);
  const drainedIterablesRef = useRef<WeakMap<object, ReactNode[][]> | undefined>(undefined);
  if (!pendingPropsRef.current) pendingPropsRef.current = new WeakMap();
  if (!drainedIterablesRef.current) drainedIterablesRef.current = new WeakMap();

  let state: FieldFeedbackState;
  let iterablesForCommit: Set<object> | undefined;

  if (committedPropsRef.current === allProps && committedStateRef.current) {
    state = committedStateRef.current;
  } else {
    const sameTurn = pendingPropsRef.current.get(allProps);
    if (sameTurn) {
      state = sameTurn;
    } else if (!hasCommittedRef.current) {
      // On initial mount before the fiber commits, let React's own reconciler evaluate
      // non-static children (including Suspense promises and generators) inside its fiber tree
      // so suspended first-mount work never leaks across roots or gets lost on sibling throws.
      const kind = classifyFeedbackNode(allProps.children);
      revisionRef.current += 1;
      state = {
        kind,
        node: kind === 'empty' ? null : allProps.children,
        revision: revisionRef.current,
      };
      const cache = pendingPropsRef.current;
      cache.set(allProps, state);
      const clearPending = () => cache.delete(allProps);
      if (typeof queueMicrotask === 'function') queueMicrotask(clearPending);
      else void Promise.resolve().then(clearPending);
    } else {
      const seenIterables = new Set<object>();
      const nextDrained = new Map<object, ReactNode[][]>();
      const passCounts = new WeakMap<object, number>();
      let normalized: NormalizedNode;
      try {
        normalized = normalizeRenderableNode(
          allProps.children,
          drainedIterablesRef.current,
          nextDrained,
          passCounts,
          seenIterables,
        );
      } finally {
        mergeIterablePasses(drainedIterablesRef.current, nextDrained);
      }
      iterablesForCommit = seenIterables;
      const kind: FeedbackClassification = !normalized.hasContent
        ? 'empty'
        : containsElementNode(normalized.node)
          ? 'dynamic'
          : 'text';
      revisionRef.current += 1;
      state = { kind, node: normalized.node, revision: revisionRef.current };
      const cache = pendingPropsRef.current;
      cache.set(allProps, state);
      const clearPending = () => cache.delete(allProps);
      if (typeof queueMicrotask === 'function') queueMicrotask(clearPending);
      else void Promise.resolve().then(clearPending);
    }
  }

  useLayoutEffect(() => {
    hasCommittedRef.current = true;
    committedPropsRef.current = allProps;
    committedStateRef.current = state;
    pendingPropsRef.current?.delete(allProps);
    if (iterablesForCommit) {
      for (const iterable of iterablesForCommit) {
        drainedIterablesRef.current?.delete(iterable);
      }
    }
  });

  return state;
}

function containsElementNode(value: ReactNode): boolean {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some(containsElementNode);
  }
  if (isValidElement<{ children?: ReactNode }>(value)) {
    if (value.type === Fragment) return containsElementNode(value.props.children);
    return true;
  }
  return typeof value === 'object' && '$$typeof' in value;
}

function mergeIterablePasses(
  target: WeakMap<object, ReactNode[][]>,
  nextDrained: Map<object, ReactNode[][]>,
): void {
  for (const [iterable, passes] of nextDrained) {
    const existing = target.get(iterable);
    if (existing) {
      for (let idx = 0; idx < passes.length; idx++) {
        if (passes[idx] !== undefined) existing[idx] = passes[idx]!;
      }
    } else {
      target.set(iterable, passes);
    }
  }
}

const ITERATOR_PROTOTYPE: object | null = (() => {
  try {
    const arrIter = [].values();
    const iterProto = Object.getPrototypeOf(arrIter);
    return iterProto ? Object.getPrototypeOf(iterProto) : null;
  } catch {
    return null;
  }
})();

function isIterableNode(value: unknown): value is Iterable<ReactNode> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function'
  );
}

function isThenableNode(value: unknown): value is PromiseLike<ReactNode> {
  return (
    (typeof value === 'object' || typeof value === 'function') &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

function isBuiltInIteratorObject(iterator: unknown): boolean {
  if ((typeof iterator !== 'object' && typeof iterator !== 'function') || iterator === null) {
    return false;
  }
  if (
    ITERATOR_PROTOTYPE !== null &&
    Object.prototype.isPrototypeOf.call(ITERATOR_PROTOTYPE, iterator)
  ) {
    return true;
  }
  // Cross-realm (iframe / node:vm) built-in iterators inherit `%IteratorPrototype%`
  // from their own realm, exposing a data `[Symbol.iterator]` property on the prototype chain.
  let proto: object | null = Object.getPrototypeOf(iterator);
  while (proto !== null && Object.getPrototypeOf(proto) !== null) {
    const desc = Object.getOwnPropertyDescriptor(proto, Symbol.iterator);
    if (
      desc &&
      'value' in desc &&
      typeof desc.value === 'function' &&
      desc.value.name === '[Symbol.iterator]'
    ) {
      return true;
    }
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}

function isRepeatableCollection(value: object): boolean {
  try {
    Set.prototype.has.call(value, undefined);
    return true;
  } catch {
    // Not a Set internal-slot instance.
  }
  try {
    Map.prototype.has.call(value, undefined);
    return true;
  } catch {
    return false;
  }
}

function recordIterablePass(
  nextDrained: Map<object, ReactNode[][]> | undefined,
  value: object,
  occIndex: number,
  items: ReactNode[],
): void {
  if (!nextDrained) return;
  let passes = nextDrained.get(value);
  if (!passes) {
    passes = [];
    nextDrained.set(value, passes);
  }
  passes[occIndex] = items;
}

function normalizeRenderableNode(
  value: ReactNode | PromiseLike<ReactNode> | undefined,
  prevDrained?: WeakMap<object, ReactNode[][]>,
  nextDrained?: Map<object, ReactNode[][]>,
  passCounts?: WeakMap<object, number>,
  seenIterables?: Set<object>,
): NormalizedNode {
  if (isThenableNode(value)) {
    return normalizeRenderableNode(use(value), prevDrained, nextDrained, passCounts, seenIterables);
  }
  if (value === null || value === undefined || typeof value === 'boolean' || value === '') {
    return { hasContent: false, node: null };
  }
  if (typeof value === 'string') {
    return value.trim() === ''
      ? { hasContent: false, node: value }
      : { hasContent: true, node: value };
  }
  if (Array.isArray(value)) {
    const items = value.map((item) =>
      normalizeRenderableNode(item, prevDrained, nextDrained, passCounts, seenIterables),
    );
    const hasContent = items.some((entry) => entry.hasContent);
    if (!hasContent) return { hasContent: false, node: null };
    return { hasContent: true, node: items.map((entry) => entry.node) };
  }
  if (isValidElement<{ children?: ReactNode }>(value)) {
    if (value.type !== Fragment && typeof value.type !== 'string') {
      return { hasContent: true, node: value };
    }
    if (value.props.children === undefined) {
      return value.type === Fragment
        ? { hasContent: false, node: null }
        : { hasContent: true, node: value };
    }
    const normalized = normalizeRenderableNode(
      value.props.children,
      prevDrained,
      nextDrained,
      passCounts,
      seenIterables,
    );
    if (value.type === Fragment && !normalized.hasContent) return { hasContent: false, node: null };
    return { hasContent: true, node: cloneElement(value, undefined, normalized.node) };
  }
  if (typeof value !== 'string' && isIterableNode(value)) {
    // Cache each occurrence of a single-pass iterable (`iterator === value` or ES
    // `%IteratorPrototype%` cursor, excluding `Set`/`Map`) before calling `value[Symbol.iterator]()`
    // so both first and repeated single-pass occurrences replay identically on Suspense retries
    // without re-acquiring cursors, while custom repeatable factories still re-evaluate live.
    const canCacheForRetry = !isRepeatableCollection(value);
    const occIndex = passCounts?.get(value) ?? 0;
    if (canCacheForRetry && passCounts) passCounts.set(value, occIndex + 1);
    if (canCacheForRetry) {
      const prevPasses = prevDrained?.get(value);
      const cachedItems = prevPasses?.[occIndex];
      if (cachedItems !== undefined) {
        seenIterables?.add(value);
        recordIterablePass(nextDrained, value, occIndex, cachedItems);
        return normalizeRenderableNode(
          cachedItems,
          prevDrained,
          nextDrained,
          passCounts,
          seenIterables,
        );
      }
    }
    const iterator = value[Symbol.iterator]();
    const isBuiltInEsIterator = isBuiltInIteratorObject(iterator);
    const isSinglePass =
      canCacheForRetry && ((iterator as unknown) === value || isBuiltInEsIterator);
    if (isSinglePass) seenIterables?.add(value);
    const items: ReactNode[] = [];
    for (;;) {
      const step = iterator.next();
      if (step.done) break;
      items.push(step.value);
    }
    if (isSinglePass) {
      recordIterablePass(nextDrained, value, occIndex, items);
    }
    if (items.length > 0) {
      return normalizeRenderableNode(items, prevDrained, nextDrained, passCounts, seenIterables);
    }
    return { hasContent: false, node: null };
  }
  return { hasContent: true, node: value };
}

/** Validation error message linked via `aria-describedby` and rendered in `--color-destructive-text`. */
export function FieldError(allProps: FieldErrorProps): ReactElement | null {
  const { id, className, style, hidden, children: _children, ...props } = allProps;
  const slotId = useId();
  const ctx = useFieldMeta('FieldError');
  const actions = useFieldActions('FieldError');
  const feedback = useFieldFeedbackChildren(allProps);
  const containerHidden = isFeedbackContainerExplicitlyHidden(allProps);
  const hasStaticInline = !containerHidden && feedback.kind !== 'empty';
  const hasElement = hasStaticInline && feedback.kind === 'dynamic';
  const fallback = normalizeRenderableNode(ctx.error);
  const hasFallback = !containerHidden && fallback.hasContent;
  const hasAnyStatic = hasStaticInline || hasFallback;
  const effectiveId = id ?? ctx.resolvedErrorIds.get(slotId) ?? ctx.errorId;
  const presence = useFeedbackContainerPresence({
    active: hasAnyStatic,
    hasStaticInline,
    hasInlineElement: hasElement,
    hasFallback,
    ownHiddenProp: Boolean(hidden),
    ownDisplayStyle: style?.display != null ? String(style.display) : '',
    probeId: effectiveId,
    probeRole: props.role ?? 'alert',
  });
  const hasInlineChildren = !containerHidden && presence.inlinePresent;
  const hasContent = !containerHidden && presence.containerPresent;
  const reserveId = !containerHidden && presence.reserveSlotId;

  useLayoutEffect(() => {
    actions.registerError(
      slotId,
      reserveId ? (id ?? null) : undefined,
      hasContent,
      hasInlineChildren,
    );
  }, [slotId, reserveId, hasInlineChildren, hasContent, id, actions]);

  useLayoutEffect(() => {
    return () => actions.registerError(slotId, undefined, false, false);
  }, [slotId, actions]);

  if (!hasAnyStatic) return null;

  const ContainerTag =
    containsBlockElementNode(feedback.node) || containsBlockElementNode(fallback.node)
      ? 'div'
      : 'p';

  return (
    <ContainerTag
      ref={presence.containerRef}
      id={hasContent ? effectiveId : undefined}
      role={hasContent ? 'alert' : undefined}
      hidden={hidden || !hasContent}
      data-slot="field-error"
      className={cn('text-xs text-destructive-text', className)}
      style={!hasContent ? { ...style, display: 'none' } : style}
      {...props}
    >
      {hasElement ? (
        <>
          <span
            ref={presence.inlineRef}
            data-field-inline=""
            hidden={!hasInlineChildren}
            aria-hidden={!hasInlineChildren || undefined}
            className={hasInlineChildren ? 'contents' : 'hidden'}
          >
            <MemoizedFeedbackSlot revision={feedback.revision}>
              {feedback.node}
            </MemoizedFeedbackSlot>
          </span>
          {!hasInlineChildren ? fallback.node : null}
        </>
      ) : hasStaticInline ? (
        feedback.node
      ) : (
        fallback.node
      )}
    </ContainerTag>
  );
}
