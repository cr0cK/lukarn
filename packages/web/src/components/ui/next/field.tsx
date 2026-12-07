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
  fieldScope: object;
  controlId: string;
  descriptionId: string;
  errorId: string;
  resolvedDescriptionIds: Map<string, string>;
  resolvedErrorIds: Map<string, string>;
  predictDescriptionId: (slotId: string, requestedId?: string) => string;
  predictErrorId: (slotId: string, requestedId?: string) => string;
  error: string | null | undefined;
}

const SLOT_FIELD_SCOPES = new WeakMap<Element, object>();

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

  const fieldScope = useMemo(() => ({}), []);
  const meta = useMemo<FieldMetaValue>(
    () => ({
      fieldScope,
      controlId,
      descriptionId,
      errorId,
      resolvedDescriptionIds,
      resolvedErrorIds,
      predictDescriptionId: (slotId, requestedId) => {
        if (requestedId) return requestedId;
        const currentRequested = descriptionRegistry.get(slotId);
        if (currentRequested === null) {
          const existing = resolvedDescriptionIds.get(slotId);
          if (existing) return existing;
        }
        const nextRegistry = new Map(descriptionRegistry);
        nextRegistry.set(slotId, null);
        return (
          resolveRegisteredIds(nextRegistry, descriptionId, explicitErrorIds).resolvedIds.get(
            slotId,
          ) ?? descriptionId
        );
      },
      predictErrorId: (slotId, requestedId) => {
        if (requestedId) return requestedId;
        const currentEntry = errorRegistry.get(slotId);
        if (currentEntry && currentEntry.requestedId === null) {
          const existing = resolvedErrorIds.get(slotId);
          if (existing) return existing;
        }
        const nextEntries = new Map<string, string | null>();
        for (const [idKey, entry] of errorRegistry) {
          nextEntries.set(idKey, entry.requestedId);
        }
        nextEntries.set(slotId, null);
        return (
          resolveRegisteredIds(nextEntries, errorId, resolvedDescriptionSet).resolvedIds.get(
            slotId,
          ) ?? errorId
        );
      },
      error,
    }),
    [
      fieldScope,
      controlId,
      descriptionId,
      errorId,
      descriptionRegistry,
      errorRegistry,
      explicitErrorIds,
      resolvedDescriptionIds,
      resolvedDescriptionSet,
      resolvedErrorIds,
      error,
    ],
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

function hasLoadedHiddenClassRule(doc: Document): boolean {
  for (let i = 0; i < doc.styleSheets.length; i++) {
    try {
      const rules = doc.styleSheets[i]?.cssRules;
      if (!rules) continue;
      for (let j = 0; j < rules.length; j++) {
        if (rules[j]?.cssText.includes('.hidden')) return true;
      }
    } catch {
      // Cross-origin stylesheets cannot have rules inspected cleanly; rely on computed style.
    }
  }
  return false;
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

function hasContentVisibilityHiddenStyle(el: Element): boolean {
  if (!supportsContentVisibility(el)) return false;
  if (el.isConnected && typeof getComputedStyle === 'function') {
    return getComputedStyle(el).getPropertyValue('content-visibility') === 'hidden';
  }
  const inlineStyle = 'style' in el ? (el as HTMLElement).style : undefined;
  return inlineStyle?.getPropertyValue?.('content-visibility') === 'hidden';
}

function areContentsSkippedByContentVisibility(el: Element): boolean {
  if (!hasContentVisibilityHiddenStyle(el)) return false;
  const computedDisplay =
    el.isConnected && typeof getComputedStyle === 'function' ? getComputedStyle(el).display : '';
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

function hasSkippedContentVisibilityTarget(
  el: Element,
  selfSlotContainer?: Element,
  selfSlotIds?: ReadonlySet<string>,
): boolean {
  if (
    !isMeasurementWrapper(el, selfSlotContainer, selfSlotIds) &&
    areContentsSkippedByContentVisibility(el)
  ) {
    return true;
  }
  for (let anc = el.parentElement; anc; anc = anc.parentElement) {
    if (isMeasurementWrapper(anc, selfSlotContainer, selfSlotIds)) continue;
    if (areContentsSkippedByContentVisibility(anc)) return true;
  }
  return false;
}

function isSubtreeCollapsed(el: Element): boolean {
  if (el.getAttribute('aria-hidden') === 'true') return true;
  const inlineDisplay = 'style' in el ? (el as HTMLElement).style?.display : undefined;
  if (el.isConnected && typeof getComputedStyle === 'function') {
    const computedDisplay = getComputedStyle(el).display;
    if (computedDisplay === 'none') return true;
    if (!computedDisplay && (el.hasAttribute('hidden') || inlineDisplay === 'none')) return true;
  } else if (el.hasAttribute('hidden') || inlineDisplay === 'none') {
    return true;
  }
  if (
    !inlineDisplay &&
    el.classList.contains('hidden') &&
    (!el.ownerDocument || !hasLoadedHiddenClassRule(el.ownerDocument))
  ) {
    const hasResponsiveDisplayOverride = Array.from(el.classList).some((cls) =>
      /:(?:inline|block|inline-block|flex|inline-flex|grid|contents|table|list-item)$/.test(cls),
    );
    if (!hasResponsiveDisplayOverride) return true;
  }
  return false;
}

function isSelfInvisible(el: Element): boolean {
  if (el.isConnected && typeof getComputedStyle === 'function') {
    const computed = getComputedStyle(el).visibility;
    if (computed === 'hidden' || computed === 'collapse') return true;
    if (computed) return false;
  }
  const inlineVisibility = 'style' in el ? (el as HTMLElement).style?.visibility : undefined;
  return inlineVisibility === 'hidden' || inlineVisibility === 'collapse';
}

function getSlotInlineWrapper(node: Element): Element | null {
  for (let child = node.firstElementChild; child; child = child.nextElementSibling) {
    if (child.hasAttribute('data-field-inline')) return child;
  }
  return null;
}

function reachesSlotContainer(
  node: Element,
  selfSlotContainer: Element,
  selfSlotIds?: ReadonlySet<string>,
  seen: Set<Element> = new Set(),
): boolean {
  if (node === selfSlotContainer) return true;
  if (seen.has(node)) return false;
  seen.add(node);
  const doc = node.ownerDocument;
  if (!doc) return false;
  const checkTree = (el: Element): boolean => {
    const canExposeLabel = el.hasAttribute('data-field-inline') || !isSelfInvisible(el);
    const labelledBy = canExposeLabel ? el.getAttribute('aria-labelledby')?.trim() : undefined;
    if (labelledBy) {
      for (const token of labelledBy.split(/\s+/)) {
        if (!token) continue;
        if (selfSlotIds?.has(token)) return true;
        const nextTarget = doc.getElementById(token);
        if (!nextTarget) continue;
        if (reachesSlotContainer(nextTarget, selfSlotContainer, selfSlotIds, seen)) return true;
      }
    }
    for (let child = el.firstElementChild; child; child = child.nextElementSibling) {
      if (child === selfSlotContainer) return true;
      // Ignore collapsed branches except our own `[data-field-inline]` measurement wrapper.
      if (!child.hasAttribute('data-field-inline') && isSubtreeCollapsed(child)) continue;
      if (checkTree(child)) return true;
    }
    return false;
  };
  return checkTree(node);
}

function isMeasurementWrapper(
  node: Element,
  selfSlotContainer?: Element,
  selfSlotIds?: ReadonlySet<string>,
): boolean {
  if (node.hasAttribute('data-field-inline')) return true;
  if (selfSlotContainer === undefined) return false;
  if (node === selfSlotContainer) return true;
  return (
    getSlotInlineWrapper(node) !== null &&
    reachesSlotContainer(node, selfSlotContainer, selfSlotIds)
  );
}

function isElementHiddenForAccName(
  el: Element,
  selfSlotContainer?: Element,
  selfSlotIds?: ReadonlySet<string>,
): boolean {
  if (
    !isMeasurementWrapper(el, selfSlotContainer, selfSlotIds) &&
    (isSubtreeCollapsed(el) || isSelfInvisible(el))
  ) {
    return true;
  }
  const canUseComputed = el.isConnected && typeof getComputedStyle === 'function';
  let visibilityOverridden =
    canUseComputed || ('style' in el && (el as HTMLElement).style?.visibility === 'visible');
  for (let anc = el.parentElement; anc; anc = anc.parentElement) {
    if (isMeasurementWrapper(anc, selfSlotContainer, selfSlotIds)) continue;
    if (isSubtreeCollapsed(anc)) return true;
    if (!visibilityOverridden) {
      const vis = 'style' in anc ? (anc as HTMLElement).style?.visibility : undefined;
      if (vis === 'visible') visibilityOverridden = true;
      else if (vis === 'hidden' || vis === 'collapse') return true;
    }
  }
  return false;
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

function getEffectiveAriaRole(el: Element): string | null {
  const raw = el.getAttribute('role');
  if (!raw) return null;
  for (const token of raw.trim().toLowerCase().split(/\s+/)) {
    if (CONCRETE_ARIA_ROLES.has(token)) return token;
  }
  return null;
}

function isPresentationalRole(el: Element): boolean {
  const role = getEffectiveAriaRole(el);
  return role === 'presentation' || role === 'none';
}

function hasImageAltLabel(el: Element): boolean {
  return (
    el.localName === 'img' && !isPresentationalRole(el) && Boolean(el.getAttribute('alt')?.trim())
  );
}

function hasSvgDirectTitle(el: Element, allowNestedSvgElement = false): boolean {
  if (el.localName !== 'svg' && (!allowNestedSvgElement || el.closest('svg') === null)) {
    return false;
  }
  for (let child = el.firstElementChild; child; child = child.nextElementSibling) {
    if (child.localName !== 'title') continue;
    if (child.hasAttribute('hidden') || child.getAttribute('aria-hidden') === 'true') {
      continue;
    }
    if (child.textContent?.trim()) return true;
  }
  return false;
}

function hasLabelledByTargetContent(
  target: Element,
  visited: Set<Element>,
  includeHiddenSubtree: boolean,
  selfSlotContainer?: Element,
  selfSlotIds?: ReadonlySet<string>,
  isReferencedRoot = true,
): boolean {
  if (visited.has(target)) return false;
  if (!includeHiddenSubtree && isElementHiddenForAccName(target, selfSlotContainer, selfSlotIds)) {
    return false;
  }
  visited.add(target);
  if (target.getAttribute('aria-label')?.trim()) return true;
  if (hasImageAltLabel(target)) return true;
  if (hasSkippedContentVisibilityTarget(target, selfSlotContainer, selfSlotIds)) {
    return false;
  }
  if (hasSvgDirectTitle(target, isReferencedRoot)) {
    return true;
  }
  if (isClosedDetailsElement(target)) {
    const summary = getClosedDetailsSummary(target);
    if (!summary) return false;
    return hasLabelledByTargetContent(
      summary,
      visited,
      includeHiddenSubtree,
      selfSlotContainer,
      selfSlotIds,
      false,
    );
  }
  const inlineWrapper = getSlotInlineWrapper(target);
  const ignoreSlotFallback =
    inlineWrapper !== null &&
    selfSlotContainer !== undefined &&
    reachesSlotContainer(target, selfSlotContainer, selfSlotIds);
  for (let child = target.firstChild; child; child = child.nextSibling) {
    // Ignore transient fallback siblings only on self or cyclic slots referencing back to
    // `selfSlotContainer` so independent fallback labels still satisfy external `aria-labelledby`.
    if (ignoreSlotFallback && child !== inlineWrapper) continue;
    if (child.nodeType === 3) {
      if ((child.textContent?.trim().length ?? 0) > 0) return true;
    } else if (child.nodeType === 1) {
      const childEl = child as Element;
      // Only direct SVG `<title>` children name an SVG element via `hasSvgDirectTitle`.
      if (childEl.localName === 'title' && childEl.closest('svg') !== null) continue;
      if (
        hasLabelledByTargetContent(
          childEl,
          visited,
          includeHiddenSubtree,
          selfSlotContainer,
          selfSlotIds,
          false,
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

function hasResolvedAccessibleLabel(
  el: Element,
  visited: Set<Element>,
  selfSlotContainer?: Element,
  selfSlotIds?: ReadonlySet<string>,
): boolean {
  if (el.getAttribute('aria-label')?.trim()) return true;
  const labelledBy = el.getAttribute('aria-labelledby')?.trim();
  if (!labelledBy || !el.ownerDocument) return false;
  const selfScope = selfSlotContainer ? SLOT_FIELD_SCOPES.get(selfSlotContainer) : undefined;
  for (const token of labelledBy.split(/\s+/)) {
    if (!token) continue;
    const target = el.ownerDocument.getElementById(token);
    if (!target) continue;
    if (
      target !== selfSlotContainer &&
      selfScope !== undefined &&
      selfSlotIds?.has(token) &&
      SLOT_FIELD_SCOPES.get(target) === selfScope
    ) {
      // `token` is our own candidate ID currently held by a colliding sibling slot in the same
      // `Field`; activating this slot would claim `token` and drop that target label.
      continue;
    }
    // Per WAI-ARIA AccName 4.3.1, if the directly referenced target is hidden,
    // its hidden descendants also contribute; if visible, hidden descendants stay excluded.
    if (
      hasLabelledByTargetContent(
        target,
        visited,
        isElementHiddenForAccName(target, selfSlotContainer, selfSlotIds),
        selfSlotContainer,
        selfSlotIds,
      )
    ) {
      return true;
    }
  }
  return false;
}

function collectLabelledByTargets(root: Element): {
  targets: Set<Element>;
  hasMissingTarget: boolean;
} {
  const targets = new Set<Element>();
  let hasMissingTarget = false;
  const doc = root.ownerDocument;
  if (!doc) return { targets, hasMissingTarget };
  const visit = (el: Element) => {
    const labelledBy = el.getAttribute('aria-labelledby')?.trim();
    if (labelledBy) {
      for (const token of labelledBy.split(/\s+/)) {
        if (!token) continue;
        const target = doc.getElementById(token);
        if (target) targets.add(target);
        else hasMissingTarget = true;
      }
    }
    for (let child = el.firstElementChild; child; child = child.nextElementSibling) {
      visit(child);
    }
  };
  visit(root);
  return { targets, hasMissingTarget };
}

function addObserveTarget(
  map: Map<Node, MutationObserverInit>,
  node: Node | null | undefined,
  opts: MutationObserverInit,
): void {
  if (!node) return;
  const prev = map.get(node);
  map.set(node, {
    childList: Boolean(prev?.childList || opts.childList),
    characterData: Boolean(prev?.characterData || opts.characterData),
    subtree: Boolean(prev?.subtree || opts.subtree),
    attributes: Boolean(prev?.attributes || opts.attributes),
  });
}

function hasDirectTitleLabel(el: Element): boolean {
  if (isPresentationalRole(el)) return false;
  if (el.localName === 'img' && getEffectiveAriaRole(el) !== 'img') {
    const alt = el.getAttribute('alt');
    if (alt !== null && alt.trim() === '') return false;
  }
  return Boolean(el.getAttribute('title')?.trim());
}

function hasVisibleDomContent(
  root: Node,
  parentInvisible = false,
  visited: Set<Element> = new Set(),
  selfSlotContainer: Element | undefined = root.nodeType === 1
    ? ((root as Element).parentElement ?? undefined)
    : undefined,
  selfSlotIds?: ReadonlySet<string>,
): boolean {
  const selfEl = root.nodeType === 1 ? (root as Element) : null;
  if (selfEl && areContentsSkippedByContentVisibility(selfEl)) return false;
  if (selfEl && isClosedDetailsElement(selfEl)) {
    const summary = getClosedDetailsSummary(selfEl);
    if (!summary || isSubtreeCollapsed(summary)) return false;
    const summaryInvisible = isSelfInvisible(summary);
    if (
      !summaryInvisible &&
      (hasResolvedAccessibleLabel(summary, visited, selfSlotContainer, selfSlotIds) ||
        hasDirectTitleLabel(summary) ||
        hasImageAltLabel(summary))
    ) {
      return true;
    }
    return hasVisibleDomContent(summary, summaryInvisible, visited, selfSlotContainer, selfSlotIds);
  }
  const currentInvisible = selfEl ? isSelfInvisible(selfEl) : parentInvisible;
  for (let child = root.firstChild; child; child = child.nextSibling) {
    if (child.nodeType === 3) {
      if (!currentInvisible && (child.textContent?.trim().length ?? 0) > 0) return true;
    } else if (child.nodeType === 1) {
      const el = child as Element;
      if (el.localName === 'title' && el.closest('svg') !== null) continue;
      if (isSubtreeCollapsed(el)) continue;
      const childInvisible = isSelfInvisible(el);
      if (
        !childInvisible &&
        (hasResolvedAccessibleLabel(el, visited, selfSlotContainer, selfSlotIds) ||
          hasDirectTitleLabel(el) ||
          (!areContentsSkippedByContentVisibility(el) && hasSvgDirectTitle(el)) ||
          hasImageAltLabel(el))
      ) {
        return true;
      }
      if (hasVisibleDomContent(el, childInvisible, visited, selfSlotContainer, selfSlotIds)) {
        return true;
      }
    }
  }
  return false;
}

function useRenderedElementPresence(
  active: boolean,
  hasElement: boolean,
  selfSlotId?: string,
  propsIdentity?: object,
): {
  present: boolean;
  ref: (node: HTMLSpanElement | null) => void;
  nodeRef: { current: HTMLSpanElement | null };
} {
  const nodeRef = useRef<HTMLSpanElement | null>(null);
  const selfSlotIdRef = useRef<string | undefined>(undefined);
  const measurementStateRef = useRef({ active, hasElement });
  const postEventTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastPropsRef = useRef<object | undefined>(undefined);
  const recentSelfIdsRef = useRef<Set<string>>(new Set());
  const [domPresent, setDomPresent] = useState(false);

  const measure = () => {
    const currentNode = nodeRef.current;
    if (!currentNode) return;
    const el: HTMLSpanElement = currentNode;
    const activeIds = new Set(recentSelfIdsRef.current);
    if (selfSlotIdRef.current) activeIds.add(selfSlotIdRef.current);
    const next = hasVisibleDomContent(
      el,
      false,
      new Set(),
      el.parentElement ?? undefined,
      activeIds,
    );
    setDomPresent((prev) => (prev === next ? prev : next));
  };
  const measureRef = useRef(measure);

  useEffect(() => {
    return () => {
      if (postEventTimerRef.current !== undefined) {
        clearTimeout(postEventTimerRef.current);
        postEventTimerRef.current = undefined;
      }
    };
  }, []);

  useLayoutEffect(() => {
    // Publish committed measurement state inside layout effect so uncommitted
    // concurrent/Suspense renders never overwrite active timer or slot metadata.
    if (propsIdentity !== undefined && lastPropsRef.current !== propsIdentity) {
      lastPropsRef.current = propsIdentity;
      recentSelfIdsRef.current.clear();
    }
    if (selfSlotId) recentSelfIdsRef.current.add(selfSlotId);
    selfSlotIdRef.current = selfSlotId;
    measurementStateRef.current = { active, hasElement };
    measureRef.current = measure;
    const recent = recentSelfIdsRef.current;
    let unmounted = false;
    const clearStale = () => {
      if (unmounted) return;
      const hadExtra =
        recent.size > 1 ||
        (recent.size === 1 &&
          selfSlotIdRef.current !== undefined &&
          !recent.has(selfSlotIdRef.current));
      recent.clear();
      if (selfSlotIdRef.current) recent.add(selfSlotIdRef.current);
      if (
        hadExtra &&
        measurementStateRef.current.active &&
        measurementStateRef.current.hasElement &&
        nodeRef.current?.isConnected
      ) {
        measure();
      }
    };
    if (typeof queueMicrotask === 'function') queueMicrotask(clearStale);
    else void Promise.resolve().then(clearStale);
    const currentNode = nodeRef.current;
    if (!active || !hasElement || !currentNode) {
      if (postEventTimerRef.current !== undefined) {
        clearTimeout(postEventTimerRef.current);
        postEventTimerRef.current = undefined;
      }
      return () => {
        unmounted = true;
      };
    }
    const el: HTMLSpanElement = currentNode;
    let observedRegistrations = new Map<Node, MutationObserverInit>();
    let observedMissing = false;
    const buildRegistrations = (targets: Set<Element>): Map<Node, MutationObserverInit> => {
      const registrations = new Map<Node, MutationObserverInit>();
      addObserveTarget(registrations, el, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
      });
      addObserveTarget(registrations, el.closest('[data-slot="field"]'), {
        childList: true,
        attributes: true,
        subtree: true,
      });
      for (let ancestor = el.parentElement; ancestor; ancestor = ancestor.parentElement) {
        addObserveTarget(registrations, ancestor, { attributes: true });
      }
      for (const target of targets) {
        addObserveTarget(registrations, target, {
          childList: true,
          characterData: true,
          subtree: true,
          attributes: true,
        });
        for (let anc = target.parentElement; anc; anc = anc.parentElement) {
          addObserveTarget(registrations, anc, {
            childList: true,
            attributes: true,
          });
        }
      }
      addObserveTarget(registrations, el.ownerDocument?.head, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
      });
      return registrations;
    };
    const sameObservationState = (
      nextRegistrations: Map<Node, MutationObserverInit>,
      nextMissing: boolean,
    ): boolean => {
      if (nextMissing !== observedMissing) return false;
      if (nextRegistrations.size !== observedRegistrations.size) return false;
      for (const [node, opts] of nextRegistrations) {
        const prev = observedRegistrations.get(node);
        if (
          !prev ||
          prev.childList !== opts.childList ||
          prev.characterData !== opts.characterData ||
          prev.subtree !== opts.subtree ||
          prev.attributes !== opts.attributes
        ) {
          return false;
        }
      }
      return true;
    };
    const handleMutation = () => {
      const next = collectLabelledByTargets(el);
      const nextRegistrations = buildRegistrations(next.targets);
      if (!sameObservationState(nextRegistrations, next.hasMissingTarget)) {
        attach(nextRegistrations, next.hasMissingTarget);
      }
      measure();
    };
    const observer = new MutationObserver(handleMutation);
    const missingObserver = new MutationObserver(handleMutation);
    function attach(
      registrations: Map<Node, MutationObserverInit>,
      hasMissingTarget: boolean,
    ): void {
      observer.disconnect();
      for (const [node, opts] of registrations) {
        observer.observe(node, opts);
      }
      missingObserver.disconnect();
      if (hasMissingTarget && el.ownerDocument?.body) {
        missingObserver.observe(el.ownerDocument.body, {
          childList: true,
          subtree: true,
          attributeFilter: ['id'],
        });
      }
      observedRegistrations = registrations;
      observedMissing = hasMissingTarget;
    }
    const initial = collectLabelledByTargets(el);
    attach(buildRegistrations(initial.targets), initial.hasMissingTarget);
    measure();
    const doc = el.ownerDocument;
    const win = doc?.defaultView;
    const handleStylesheetSettled = (event: Event) => {
      const target = event.target as Element | null;
      if (!target || target.nodeType !== 1) return;
      if (
        target.localName === 'style' ||
        (target.localName === 'link' && /\bstylesheet\b/i.test(target.getAttribute('rel') ?? ''))
      ) {
        measure();
      }
    };
    const scheduleMeasure = () => {
      if (postEventTimerRef.current !== undefined) clearTimeout(postEventTimerRef.current);
      postEventTimerRef.current = setTimeout(() => {
        postEventTimerRef.current = undefined;
        const state = measurementStateRef.current;
        if (state.active && state.hasElement && nodeRef.current?.isConnected) {
          measureRef.current();
        }
      }, 0);
    };
    const handleStateEvent = () => {
      measure();
      scheduleMeasure();
    };
    const stateEvents = ['change', 'input', 'toggle', 'focusin', 'focusout'] as const;
    for (const type of stateEvents) {
      doc?.addEventListener(type, handleStateEvent, true);
    }
    doc?.addEventListener('reset', scheduleMeasure, true);
    doc?.addEventListener('load', handleStylesheetSettled, true);
    doc?.addEventListener('error', handleStylesheetSettled, true);
    win?.addEventListener('resize', measure);
    return () => {
      unmounted = true;
      observer.disconnect();
      missingObserver.disconnect();
      for (const type of stateEvents) {
        doc?.removeEventListener(type, handleStateEvent, true);
      }
      doc?.removeEventListener('reset', scheduleMeasure, true);
      doc?.removeEventListener('load', handleStylesheetSettled, true);
      doc?.removeEventListener('error', handleStylesheetSettled, true);
      win?.removeEventListener('resize', measure);
    };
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
  const candidateSlotId = ctx.predictDescriptionId(slotId, id);
  const elementPresence = useRenderedElementPresence(
    hasStaticContent,
    hasElement,
    candidateSlotId,
    allProps,
  );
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
      ref={(node: Element | null) => {
        if (node) SLOT_FIELD_SCOPES.set(node, ctx.fieldScope);
      }}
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
    try {
      resolved = normalizeRenderableNode(
        allProps.children,
        drainedIterablesRef.current,
        nextDrained,
        passCounts,
        seenIterables,
      );
    } finally {
      for (const [iterable, passes] of nextDrained) {
        const existing = drainedIterablesRef.current.get(iterable);
        if (existing) {
          for (let idx = 0; idx < passes.length; idx++) {
            if (passes[idx] !== undefined) existing[idx] = passes[idx]!;
          }
        } else {
          drainedIterablesRef.current.set(iterable, passes);
        }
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
  const { id, className, children: _children, ...props } = allProps;
  const slotId = useId();
  const ctx = useFieldMeta('FieldError');
  const actions = useFieldActions('FieldError');
  const normalizedInline = useNormalizedChildren(allProps);
  const hasStaticInline = normalizedInline.hasContent;
  const hasElement = hasStaticInline && containsElementNode(normalizedInline.node);
  const effectiveId = id ?? ctx.resolvedErrorIds.get(slotId) ?? ctx.errorId;
  const candidateSlotId = ctx.predictErrorId(slotId, id);
  const inlinePresence = useRenderedElementPresence(
    hasStaticInline,
    hasElement,
    candidateSlotId,
    allProps,
  );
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
      ref={(node: Element | null) => {
        if (node) SLOT_FIELD_SCOPES.set(node, ctx.fieldScope);
      }}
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
