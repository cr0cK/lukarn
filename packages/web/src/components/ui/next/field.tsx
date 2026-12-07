import { Slot } from '@radix-ui/react-slot';
import {
  Children,
  cloneElement,
  createContext,
  forwardRef,
  Fragment,
  type HTMLAttributes,
  isValidElement,
  type ReactElement,
  type ReactNode,
  use,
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

interface ErrorSlotRegistration {
  requestedId: string | null;
  hasInline: boolean;
}

interface FieldActionsValue {
  setControlIdOverride: (id: string | undefined) => void;
  registerDescription: (slotId: string, requestedId: string | null | undefined) => void;
  registerError: (
    slotId: string,
    requestedId: string | null | undefined,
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

function resolveRegisteredIds(
  registry: Map<string, string | null>,
  defaultBaseId: string,
  reservedIds?: ReadonlySet<string>,
): { resolvedIds: Map<string, string>; joined: string | null } {
  const used = new Set<string>(reservedIds);
  const resolvedIds = new Map<string, string>();
  for (const [slotId, explicitId] of registry) {
    if (explicitId) {
      used.add(explicitId);
      resolvedIds.set(slotId, explicitId);
    }
  }
  let suffix = 2;
  for (const [slotId, explicitId] of registry) {
    if (explicitId) continue;
    let candidate = defaultBaseId;
    while (used.has(candidate)) {
      candidate = `${defaultBaseId}-${suffix++}`;
    }
    used.add(candidate);
    resolvedIds.set(slotId, candidate);
  }
  const ordered: string[] = [];
  for (const slotId of registry.keys()) {
    const resolved = resolvedIds.get(slotId);
    if (resolved && !ordered.includes(resolved)) ordered.push(resolved);
  }
  return { resolvedIds, joined: ordered.length > 0 ? ordered.join(' ') : null };
}

/** Composable form field wrapper coordinating label association, hint/error descriptions, and invalid state. */
export function Field({ id, error, className, children, ...props }: FieldProps): ReactElement {
  const generatedId = useId();
  const [controlIdOverride, setControlIdOverride] = useState<string | undefined>(undefined);
  const [descriptionRegistry, setDescriptionRegistry] = useState<Map<string, string | null>>(
    () => new Map(),
  );
  const [errorRegistry, setErrorRegistry] = useState<Map<string, ErrorSlotRegistration>>(
    () => new Map(),
  );

  const controlId = controlIdOverride ?? id ?? generatedId;
  const descriptionId = `${generatedId}-description`;
  const errorId = `${generatedId}-error`;
  const hasInlineError = useMemo(() => {
    for (const entry of errorRegistry.values()) {
      if (entry.hasInline) return true;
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
  const { resolvedIds: resolvedErrorIds, joined: registeredErrorIds } = useMemo(() => {
    const activeEntries = new Map<string, string | null>();
    for (const [slotId, entry] of errorRegistry) {
      activeEntries.set(slotId, entry.requestedId);
    }
    return resolveRegisteredIds(activeEntries, errorId, resolvedDescriptionSet);
  }, [errorRegistry, errorId, resolvedDescriptionSet]);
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
      registerDescription: (slotId, requestedId) => {
        setDescriptionRegistry((prev) => {
          const had = prev.has(slotId);
          if (requestedId === undefined) {
            if (!had) return prev;
            const next = new Map(prev);
            next.delete(slotId);
            return next;
          }
          if (had && prev.get(slotId) === requestedId) return prev;
          const next = new Map(prev);
          next.set(slotId, requestedId);
          return next;
        });
      },
      registerError: (slotId, requestedId, hasInline) => {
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
            existing.hasInline === hasInline
          ) {
            return prev;
          }
          const next = new Map(prev);
          next.set(slotId, { requestedId, hasInline });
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
    for (const token of entry.split(/\s+/)) {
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

interface ExternalCssInfo {
  hasCrossOrigin: boolean;
  hasHasSelector: boolean;
  hasSiblingSelector: boolean;
  hasHiddenClassRule: boolean;
  watchedAttributes: Set<string>;
  watchesClasses: boolean;
  watchesIds: boolean;
  hasInputStatePseudo: boolean;
  hasFocusStatePseudo: boolean;
  hasToggleStatePseudo: boolean;
}

function collectRelationalTriggerText(selectorText: string, info: ExternalCssInfo): void {
  // Split comma-separated selector lists outside brackets/parens cleanly.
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
    const triggerText = hasHas ? part : part.slice(0, lastSiblingOp);
    let attrMatch: RegExpExecArray | null;
    const attrPattern = /\[([a-zA-Z_][a-zA-Z0-9_-]*)/g;
    while ((attrMatch = attrPattern.exec(triggerText)) !== null) {
      const attrName = attrMatch[1];
      if (attrName) info.watchedAttributes.add(attrName.toLowerCase());
    }
    if (/(?:^|[^\\])\.[a-zA-Z_-]/.test(triggerText)) info.watchesClasses = true;
    if (triggerText.includes('#')) info.watchesIds = true;
    if (
      /:(?:checked|indeterminate|invalid|user-invalid|valid|user-valid|placeholder-shown|empty|blank|read-only|read-write|in-range|out-of-range|enabled|disabled|required|optional|default)\b/i.test(
        triggerText,
      )
    ) {
      info.hasInputStatePseudo = true;
    }
    if (/:(?:focus|focus-visible|focus-within|target)\b/i.test(triggerText)) {
      info.hasFocusStatePseudo = true;
    }
    if (/:(?:open|popover-open)\b/i.test(triggerText) || info.watchedAttributes.has('open')) {
      info.hasToggleStatePseudo = true;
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
      if (
        selectorText.includes('~') ||
        selectorText.includes('+') ||
        selectorText.includes(':has(')
      ) {
        collectRelationalTriggerText(selectorText, info);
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
    hasHiddenClassRule: false,
    watchedAttributes: new Set(),
    watchesClasses: false,
    watchesIds: false,
    hasInputStatePseudo: false,
    hasFocusStatePseudo: false,
    hasToggleStatePseudo: false,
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
  if (el.getAttribute('aria-hidden') === 'true') return true;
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
  for (const token of raw.trim().toLowerCase().split(/\s+/)) {
    if (CONCRETE_ARIA_ROLES.has(token)) return token;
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

interface PresenceCoordinatorEntry {
  el: HTMLSpanElement;
  measure: (hasHiddenRule: boolean) => void;
  active: boolean;
}

interface DocumentPresenceCoordinator {
  doc: Document;
  entries: Set<PresenceCoordinatorEntry>;
  observedTargets: WeakSet<Node>;
  pendingEntries: Set<PresenceCoordinatorEntry>;
  timer: ReturnType<typeof setTimeout> | undefined;
  cssInfo: ExternalCssInfo | null;
  cssSignature: string;
  getCssInfo: () => ExternalCssInfo;
  syncEntry: (entry: PresenceCoordinatorEntry) => void;
  unregisterEntry: (entry: PresenceCoordinatorEntry) => void;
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
const PRESENCE_STATE_EVENTS = ['change', 'input', 'toggle', 'focusin', 'focusout'] as const;

function isNodeAffected(
  entry: PresenceCoordinatorEntry,
  target: Node,
  css: ExternalCssInfo,
  kind: 'input' | 'focus' | 'toggle' | 'mutation' | 'reset',
  attributeName: string | null,
  mutationType?: MutationRecordType,
): boolean {
  const fieldRoot = entry.el.closest('[data-slot="field"]') ?? entry.el;
  if (fieldRoot.contains(target)) {
    return true;
  }
  if (target.contains(fieldRoot)) {
    if (
      kind === 'mutation' &&
      mutationType === 'childList' &&
      !css.hasCrossOrigin &&
      !css.hasHasSelector &&
      !css.hasSiblingSelector
    ) {
      return false;
    }
    return true;
  }
  if (kind === 'reset') {
    return false;
  }
  if (!css.hasCrossOrigin && !css.hasHasSelector && !css.hasSiblingSelector) {
    return false;
  }
  if (kind === 'input') {
    if (!css.hasInputStatePseudo && !css.hasCrossOrigin) return false;
  } else if (kind === 'focus') {
    if (!css.hasFocusStatePseudo && !css.hasCrossOrigin) return false;
  } else if (kind === 'toggle') {
    if (!css.hasToggleStatePseudo && !css.hasCrossOrigin) return false;
  } else {
    // External DOM mutation: skip attribute writes not referenced by relational CSS.
    if (attributeName !== null && !css.hasCrossOrigin) {
      const attrLower = attributeName.toLowerCase();
      const matchesWatched =
        css.watchedAttributes.has(attrLower) ||
        (attrLower === 'class' && css.watchesClasses) ||
        (attrLower === 'id' && css.watchesIds);
      if (!matchesWatched) return false;
    }
  }
  if (css.hasHasSelector || css.hasCrossOrigin) return true;
  // Sibling combinators (`+`, `~`) only flow forward in document order.
  return Boolean(target.compareDocumentPosition(fieldRoot) & Node.DOCUMENT_POSITION_FOLLOWING);
}

function getDocumentCoordinator(doc: Document): DocumentPresenceCoordinator {
  const existing = DOCUMENT_COORDINATORS.get(doc);
  if (existing) return existing;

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
    kind: 'input' | 'focus' | 'toggle' | 'mutation' | 'reset',
    attributeName: string | null,
    mutationType?: MutationRecordType,
  ): PresenceCoordinatorEntry[] => {
    const css = coordinator.getCssInfo();
    const affected: PresenceCoordinatorEntry[] = [];
    for (const entry of entries) {
      if (!entry.active || !entry.el.isConnected) continue;
      if (isNodeAffected(entry, target, css, kind, attributeName, mutationType)) {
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
    DOCUMENT_COORDINATORS.delete(doc);
  };

  DOCUMENT_COORDINATORS.set(doc, coordinator);
  return coordinator;
}

function useRenderedElementPresence(
  active: boolean,
  hasElement: boolean,
): {
  present: boolean;
  ref: (node: HTMLSpanElement | null) => void;
  nodeRef: { current: HTMLSpanElement | null };
} {
  const nodeRef = useRef<HTMLSpanElement | null>(null);
  const [domPresent, setDomPresent] = useState(false);
  const measureImplRef = useRef<(hasHiddenRule?: boolean) => void>(() => {});
  const coordinatorEntryRef = useRef<PresenceCoordinatorEntry | null>(null);
  const activeCoordinatorRef = useRef<DocumentPresenceCoordinator | null>(null);

  measureImplRef.current = (hasHiddenRule?: boolean) => {
    const currentNode = nodeRef.current;
    if (!currentNode) return;
    const next = hasVisibleDomContent(currentNode, false, new Map(), hasHiddenRule);
    setDomPresent((prev) => (prev === next ? prev : next));
  };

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
    const currentNode = nodeRef.current;
    if (!active || !hasElement || !currentNode || !currentNode.ownerDocument) {
      if (activeCoordinatorRef.current && coordinatorEntryRef.current) {
        activeCoordinatorRef.current.unregisterEntry(coordinatorEntryRef.current);
      }
      activeCoordinatorRef.current = null;
      coordinatorEntryRef.current = null;
      return;
    }
    const doc = currentNode.ownerDocument;
    const coordinator = getDocumentCoordinator(doc);
    if (
      activeCoordinatorRef.current &&
      activeCoordinatorRef.current !== coordinator &&
      coordinatorEntryRef.current
    ) {
      activeCoordinatorRef.current.unregisterEntry(coordinatorEntryRef.current);
      coordinatorEntryRef.current = null;
    }
    let entry = coordinatorEntryRef.current;
    if (!entry || entry.el !== currentNode) {
      if (entry) coordinator.unregisterEntry(entry);
      entry = {
        el: currentNode,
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

  return {
    present: active && (!hasElement || domPresent),
    ref: (node) => {
      nodeRef.current = node;
    },
    nodeRef,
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

/** Helper description linked to the field control via `aria-describedby`. */
export function FieldDescription(allProps: FieldDescriptionProps): ReactElement | null {
  const { id, className, children: _children, ...props } = allProps;
  const slotId = useId();
  const ctx = useFieldMeta('FieldDescription');
  const actions = useFieldActions('FieldDescription');
  const normalized = useNormalizedChildren(allProps);
  const hasStaticContent = normalized.hasContent;
  const hasElement = hasStaticContent && containsElementNode(normalized.node);
  const effectiveId = id ?? ctx.resolvedDescriptionIds.get(slotId) ?? ctx.descriptionId;
  const elementPresence = useRenderedElementPresence(hasStaticContent, hasElement);
  const hasContent = elementPresence.present;

  useLayoutEffect(() => {
    actions.registerDescription(slotId, hasContent ? (id ?? null) : undefined);
  }, [slotId, hasContent, id, actions]);

  useLayoutEffect(() => {
    return () => actions.registerDescription(slotId, undefined);
  }, [slotId, actions]);

  if (!hasStaticContent) return null;

  const ContainerTag = containsBlockElementNode(normalized.node) ? 'div' : 'p';

  return (
    <ContainerTag
      id={hasContent ? effectiveId : undefined}
      hidden={!hasContent}
      data-slot="field-description"
      className={cn('text-xs text-muted-foreground', !hasContent && 'hidden', className)}
      {...props}
    >
      {hasElement ? (
        <span
          ref={elementPresence.ref}
          data-field-inline=""
          hidden={!hasContent}
          aria-hidden={!hasContent || undefined}
          className={hasContent ? 'contents' : 'hidden'}
        >
          {normalized.node}
        </span>
      ) : (
        normalized.node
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

const PENDING_SINGLE_PASS_ITERABLES = new WeakMap<object, ReactNode[][]>();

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

function useNormalizedChildren(allProps: { children?: ReactNode }): NormalizedNode {
  const committedRef = useRef<{ props: object; entry: NormalizedNode } | undefined>(undefined);
  const pendingCacheRef = useRef<
    WeakMap<object, { entry: NormalizedNode; iterables: Set<object> }> | undefined
  >(undefined);
  const drainedIterablesRef = useRef<WeakMap<object, ReactNode[][]> | undefined>(undefined);
  if (!pendingCacheRef.current) {
    pendingCacheRef.current = new WeakMap();
  }
  if (!drainedIterablesRef.current) {
    drainedIterablesRef.current = new WeakMap();
  }

  let iterablesForCommit: Set<object> | undefined;
  let resolved: NormalizedNode;
  const pendingEntry = pendingCacheRef.current.get(allProps);
  if (committedRef.current?.props === allProps) {
    resolved = committedRef.current.entry;
  } else if (pendingEntry) {
    resolved = pendingEntry.entry;
    iterablesForCommit = pendingEntry.iterables;
  } else {
    const seenIterables = new Set<object>();
    const nextDrained = new Map<object, ReactNode[][]>();
    const passCounts = new WeakMap<object, number>();
    let suspendedInNormalize = false;
    try {
      resolved = normalizeRenderableNode(
        allProps.children,
        drainedIterablesRef.current,
        PENDING_SINGLE_PASS_ITERABLES,
        nextDrained,
        passCounts,
        seenIterables,
      );
    } catch (error) {
      suspendedInNormalize = true;
      // Preserve single-pass iterables consumed before an inline `use(thenable)` suspension
      // even if React discards the uncommitted first-mount fiber before retrying.
      mergeIterablePasses(PENDING_SINGLE_PASS_ITERABLES, nextDrained);
      throw error;
    } finally {
      if (!suspendedInNormalize) {
        mergeIterablePasses(drainedIterablesRef.current, nextDrained);
      }
    }
    iterablesForCommit = seenIterables;
    const pendingCache = pendingCacheRef.current;
    pendingCache.set(allProps, { entry: resolved, iterables: seenIterables });
    // Keep same-turn props cache only across synchronous StrictMode double-invocations;
    // single-pass iterables use `drainedIterablesRef` across async Suspense retries so
    // any co-located repeatable iterables still re-evaluate live mutations.
    const clearPending = () => pendingCache.delete(allProps);
    if (typeof queueMicrotask === 'function') queueMicrotask(clearPending);
    else void Promise.resolve().then(clearPending);
  }

  useLayoutEffect(() => {
    committedRef.current = { props: allProps, entry: resolved };
    pendingCacheRef.current?.delete(allProps);
    if (iterablesForCommit) {
      for (const iterable of iterablesForCommit) {
        drainedIterablesRef.current?.delete(iterable);
        PENDING_SINGLE_PASS_ITERABLES.delete(iterable);
      }
    }
  });

  return resolved;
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
  pendingSuspendedDrained?: WeakMap<object, ReactNode[][]>,
  nextDrained?: Map<object, ReactNode[][]>,
  passCounts?: WeakMap<object, number>,
  seenIterables?: Set<object>,
): NormalizedNode {
  if (isThenableNode(value)) {
    return normalizeRenderableNode(
      use(value),
      prevDrained,
      pendingSuspendedDrained,
      nextDrained,
      passCounts,
      seenIterables,
    );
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
      normalizeRenderableNode(
        item,
        prevDrained,
        pendingSuspendedDrained,
        nextDrained,
        passCounts,
        seenIterables,
      ),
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
      pendingSuspendedDrained,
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
      const prevPasses = prevDrained?.get(value) ?? pendingSuspendedDrained?.get(value);
      const cachedItems = prevPasses?.[occIndex];
      if (cachedItems !== undefined) {
        seenIterables?.add(value);
        recordIterablePass(nextDrained, value, occIndex, cachedItems);
        return normalizeRenderableNode(
          cachedItems,
          prevDrained,
          pendingSuspendedDrained,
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
      return normalizeRenderableNode(
        items,
        prevDrained,
        pendingSuspendedDrained,
        nextDrained,
        passCounts,
        seenIterables,
      );
    }
    return { hasContent: false, node: null };
  }
  return { hasContent: true, node: value };
}

/** Validation error message linked via `aria-describedby` and rendered in `--color-destructive-text`. */
export function FieldError(allProps: FieldErrorProps): ReactElement | null {
  const { id, className, children: _children, ...props } = allProps;
  const slotId = useId();
  const ctx = useFieldMeta('FieldError');
  const actions = useFieldActions('FieldError');
  const normalizedInline = useNormalizedChildren(allProps);
  const hasStaticInline = normalizedInline.hasContent;
  const hasElement = hasStaticInline && containsElementNode(normalizedInline.node);
  const effectiveId = id ?? ctx.resolvedErrorIds.get(slotId) ?? ctx.errorId;
  const inlinePresence = useRenderedElementPresence(hasStaticInline, hasElement);
  const hasInlineChildren = inlinePresence.present;
  const fallback = normalizeRenderableNode(ctx.error);
  const hasContent = hasInlineChildren || fallback.hasContent;

  useLayoutEffect(() => {
    actions.registerError(slotId, hasContent ? (id ?? null) : undefined, hasInlineChildren);
  }, [slotId, hasInlineChildren, hasContent, id, actions]);

  useLayoutEffect(() => {
    return () => actions.registerError(slotId, undefined, false);
  }, [slotId, actions]);

  if (!hasStaticInline && !fallback.hasContent) return null;

  const ContainerTag =
    containsBlockElementNode(normalizedInline.node) || containsBlockElementNode(fallback.node)
      ? 'div'
      : 'p';

  return (
    <ContainerTag
      id={hasContent ? effectiveId : undefined}
      role={hasContent ? 'alert' : undefined}
      hidden={!hasContent}
      data-slot="field-error"
      className={cn('text-xs text-destructive-text', !hasContent && 'hidden', className)}
      {...props}
    >
      {hasElement ? (
        <>
          <span
            ref={inlinePresence.ref}
            data-field-inline=""
            hidden={!hasInlineChildren}
            aria-hidden={!hasInlineChildren || undefined}
            className={hasInlineChildren ? 'contents' : 'hidden'}
          >
            {normalizedInline.node}
          </span>
          {!hasInlineChildren ? fallback.node : null}
        </>
      ) : hasInlineChildren ? (
        normalizedInline.node
      ) : (
        fallback.node
      )}
    </ContainerTag>
  );
}
