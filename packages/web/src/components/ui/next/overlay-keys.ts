import {
  cloneElement,
  createContext,
  createElement,
  type ForwardedRef,
  isValidElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefCallback,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const OVERLAY_NAVIGATION_KEYS = new Set([
  'Escape',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'Enter',
  ' ',
]);

/**
 * Stops propagation of Escape, navigation keys, and single-key shortcuts from
 * open floating overlays so underlying `window` listeners (such as the Lightbox
 * viewer) never navigate or close underneath.
 */
export function stopOverlayKeyPropagation(
  event: KeyboardEvent | ReactKeyboardEvent<HTMLElement>,
): void {
  if (
    OVERLAY_NAVIGATION_KEYS.has(event.key) ||
    (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey)
  ) {
    event.stopPropagation();
  }
}

interface ActiveOverlayEntry {
  id: symbol;
  parentId: symbol | null;
  contentEl: HTMLElement | null;
  isModal: boolean;
  trapsFocus: boolean;
  onEscape: (event: KeyboardEvent) => void;
}

const activeOverlays: ActiveOverlayEntry[] = [];
const activeModalRoots: Array<{
  id: symbol;
  ancestorIds: readonly symbol[];
}> = [];
const managedHiddenEls = new Set<Element>();
const managedRevealedEls = new Set<Element>();
const appOwnedAriaHiddenEls = new Set<Element>();
const managedHostObservers: MutationObserver[] = [];
const visibilitySubscribers = new Set<() => void>();
let modalFocusTrapListener: ((event: FocusEvent) => void) | null = null;
let lastModalFocusTarget: HTMLElement | null = null;
let restoringModalFocus = false;

function getLastFocusTrapModal(): ActiveOverlayEntry | undefined {
  for (let i = activeOverlays.length - 1; i >= 0; i -= 1) {
    if (activeOverlays[i]!.trapsFocus) {
      return activeOverlays[i];
    }
  }
  return undefined;
}

function syncModalFocusTrap(): void {
  if (typeof document === 'undefined' || restoringModalFocus) return;
  const activeModal = getLastFocusTrapModal();
  if (!activeModal) {
    if (modalFocusTrapListener) {
      document.removeEventListener('focusin', modalFocusTrapListener);
      modalFocusTrapListener = null;
    }
    lastModalFocusTarget = null;
    return;
  }

  const focusScopeEntries = [activeModal, ...collectOverlayDescendants(activeModal.id)];
  const isInsideScope = (node: Node | null): boolean =>
    Boolean(node && focusScopeEntries.some((entry) => entry.contentEl?.contains(node)));

  const restoreFocusToModal = (): void => {
    restoringModalFocus = true;
    try {
      if (
        lastModalFocusTarget &&
        lastModalFocusTarget.isConnected &&
        isInsideScope(lastModalFocusTarget)
      ) {
        lastModalFocusTarget.focus();
        return;
      }
      const container = activeModal.contentEl;
      if (!container || !container.isConnected) return;
      const candidate = container.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      (candidate ?? container).focus();
    } finally {
      restoringModalFocus = false;
    }
  };

  const active = document.activeElement;
  if (active instanceof HTMLElement && isInsideScope(active)) {
    lastModalFocusTarget = active;
  } else if (
    activeModal.contentEl?.isConnected &&
    !(active instanceof HTMLElement && active.closest('[data-slot="toast"]'))
  ) {
    restoreFocusToModal();
  }

  if (!modalFocusTrapListener) {
    modalFocusTrapListener = (event: FocusEvent) => {
      if (restoringModalFocus) return;
      const currentModal = getLastFocusTrapModal();
      if (!currentModal) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      const currentEntries = [currentModal, ...collectOverlayDescendants(currentModal.id)];
      if (currentEntries.some((entry) => entry.contentEl?.contains(target))) {
        if (target instanceof HTMLElement) {
          lastModalFocusTarget = target;
        }
        return;
      }
      if (target instanceof HTMLElement && target.closest('[data-slot="toast"]')) return;
      syncModalFocusTrap();
    };
    document.addEventListener('focusin', modalFocusTrapListener);
  }
}

function notifyOverlayVisibility(): void {
  for (const listener of Array.from(visibilitySubscribers)) {
    listener();
  }
}

function getLastActiveModal(): { id: symbol; ancestorIds: readonly symbol[] } | undefined {
  const lastRoot = activeModalRoots[activeModalRoots.length - 1];
  if (lastRoot) {
    return lastRoot;
  }
  const entry = getLastModalOverlay();
  if (!entry) return undefined;
  const ancestors: symbol[] = [entry.id];
  const byId = new Map(activeOverlays.map((item) => [item.id, item]));
  let cursor: ActiveOverlayEntry | undefined = entry;
  const seen = new Set<symbol>([entry.id]);
  while (cursor?.parentId && !seen.has(cursor.parentId)) {
    seen.add(cursor.parentId);
    ancestors.push(cursor.parentId);
    cursor = byId.get(cursor.parentId);
  }
  return { id: entry.id, ancestorIds: ancestors };
}

const LIVE_REGION_SELECTOR = '[aria-live], [role="status"], [role="alert"]';
const INTERACTIVE_CONTROL_SELECTOR =
  'button, a, input, select, textarea, [tabindex], [role="button"], [role="link"]';

function isLiveRegionEl(el: Element): boolean {
  return (
    el.hasAttribute('aria-live') ||
    el.getAttribute('role') === 'status' ||
    el.getAttribute('role') === 'alert'
  );
}

function hasLiveRegionDescendant(el: Element): boolean {
  return isLiveRegionEl(el) || el.querySelector(LIVE_REGION_SELECTOR) !== null;
}

function isInteractiveControlSubtree(el: Element): boolean {
  return (
    el.matches(INTERACTIVE_CONTROL_SELECTOR) ||
    el.querySelector(INTERACTIVE_CONTROL_SELECTOR) !== null
  );
}

function maskElement(el: Element): void {
  if (el.localName === 'script' || el.localName === 'style') return;
  if (el.getAttribute('aria-hidden') !== 'true') {
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-uis-hidden', 'true');
    managedHiddenEls.add(el);
  }
}

function maskNonLiveDescendants(
  el: Element,
  insideLiveRegion: boolean,
  revealedChain: Set<Element>,
): void {
  for (const child of Array.from(el.children)) {
    if (revealedChain.has(child)) continue;
    if (child.localName === 'script' || child.localName === 'style') continue;
    if (child.matches(INTERACTIVE_CONTROL_SELECTOR)) {
      maskElement(child);
      continue;
    }
    const childIsLive = isLiveRegionEl(child);
    const childHasLive = childIsLive || child.querySelector(LIVE_REGION_SELECTOR) !== null;
    if (childHasLive) {
      maskNonLiveDescendants(child, insideLiveRegion || childIsLive, revealedChain);
    } else if (insideLiveRegion && isInteractiveControlSubtree(child)) {
      maskNonLiveDescendants(child, true, revealedChain);
    } else if (!insideLiveRegion || isInteractiveControlSubtree(child)) {
      maskElement(child);
    }
  }
}

function releaseExternalAriaHidden(mutations: MutationRecord[]): boolean {
  let changed = false;
  const touched = new Set<Element>();
  const byTarget = new Map<Element, MutationRecord[]>();

  for (const mutation of mutations) {
    if (mutation.addedNodes.length > 0) {
      changed = true;
    }
    if (mutation.type === 'attributes' && mutation.target instanceof Element) {
      const attr = mutation.attributeName;
      if (
        attr === 'aria-hidden' ||
        attr === 'role' ||
        attr === 'tabindex' ||
        attr === 'aria-live'
      ) {
        changed = true;
      }
      if (attr === 'aria-hidden' || attr === 'data-aria-hidden') {
        touched.add(mutation.target);
        let list = byTarget.get(mutation.target);
        if (!list) {
          list = [];
          byTarget.set(mutation.target, list);
        }
        list.push(mutation);
      }
    }
  }

  for (const el of touched) {
    const list = byTarget.get(el)!;
    const ariaRecords = list.filter((m) => m.attributeName === 'aria-hidden');
    if (ariaRecords.length === 0) continue;

    const liveAria = el.getAttribute('aria-hidden');
    const liveDataAria = el.getAttribute('data-aria-hidden');
    let appOwned = appOwnedAriaHiddenEls.has(el);

    for (let i = 0; i < ariaRecords.length; i += 1) {
      const rec = ariaRecords[i]!;
      const nextAria = i + 1 < ariaRecords.length ? ariaRecords[i + 1]!.oldValue : liveAria;
      if ((rec.oldValue === 'true' || rec.oldValue === 'false') && nextAria === 'true') {
        appOwned = true;
      } else if (nextAria === 'false') {
        appOwned = false;
      } else if (rec.oldValue === 'true' && nextAria === null) {
        const recIdx = list.indexOf(rec);
        const nextAll = list[recIdx + 1];
        const isRadixCleanupPair =
          nextAll?.attributeName === 'data-aria-hidden' &&
          nextAll.oldValue === 'true' &&
          liveDataAria !== 'true';
        if (!isRadixCleanupPair) {
          appOwned = false;
        }
      }
    }

    if (appOwned) {
      el.removeAttribute('data-uis-hidden');
      managedHiddenEls.delete(el);
      appOwnedAriaHiddenEls.add(el);
    } else {
      appOwnedAriaHiddenEls.delete(el);
    }
  }
  return changed;
}

function collectOverlayDescendants(rootId: symbol): ActiveOverlayEntry[] {
  const subtreeIds = new Set<symbol>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const item of activeOverlays) {
      if (!subtreeIds.has(item.id) && item.parentId !== null && subtreeIds.has(item.parentId)) {
        subtreeIds.add(item.id);
        added = true;
      }
    }
  }
  return activeOverlays.filter((item) => item.id !== rootId && subtreeIds.has(item.id));
}

function getLastModalOverlay(): ActiveOverlayEntry | undefined {
  for (let i = activeOverlays.length - 1; i >= 0; i -= 1) {
    if (activeOverlays[i]!.isModal) {
      return activeOverlays[i];
    }
  }
  return undefined;
}

function getExposedOverlays(): ActiveOverlayEntry[] {
  const topmost = activeOverlays[activeOverlays.length - 1];
  if (!topmost) return [];

  const lastModal = getLastModalOverlay();
  if (lastModal) {
    return [lastModal, ...collectOverlayDescendants(lastModal.id)];
  }

  const byId = new Map(activeOverlays.map((entry) => [entry.id, entry]));
  let rootId = topmost.id;
  let cursor: ActiveOverlayEntry | undefined = topmost;
  const visited = new Set<symbol>([rootId]);
  while (cursor?.parentId !== null && cursor?.parentId !== undefined) {
    if (visited.has(cursor.parentId)) break;
    const parent = byId.get(cursor.parentId);
    if (!parent) break;
    visited.add(parent.id);
    rootId = parent.id;
    cursor = parent;
  }

  const rootEntry = byId.get(rootId);
  return [...(rootEntry ? [rootEntry] : []), ...collectOverlayDescendants(rootId)];
}

function syncOverlayAriaVisibility(): void {
  for (const observer of managedHostObservers) {
    releaseExternalAriaHidden(observer.takeRecords());
    observer.disconnect();
  }
  managedHostObservers.length = 0;

  for (const el of managedHiddenEls) {
    if (el.getAttribute('data-uis-hidden') === 'true') {
      el.removeAttribute('aria-hidden');
      el.removeAttribute('data-uis-hidden');
    }
  }
  managedHiddenEls.clear();

  for (const el of managedRevealedEls) {
    el.removeAttribute('data-uis-revealed');
    if (el.getAttribute('data-aria-hidden') === 'true') {
      el.setAttribute('aria-hidden', 'true');
    }
  }
  managedRevealedEls.clear();

  if (typeof document === 'undefined') return;
  const exposedEntries = getExposedOverlays();
  if (exposedEntries.length === 0) {
    for (const el of Array.from(appOwnedAriaHiddenEls)) {
      if (el.getAttribute('aria-hidden') !== 'true') {
        el.setAttribute('aria-hidden', 'true');
      }
      if (el.getAttribute('data-aria-hidden') === 'true') {
        // Radix <Presence> still holds a pending hideOthers cleanup; restore after it removes it.
        const ObserverCtor =
          el.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver;
        if (typeof ObserverCtor === 'function') {
          const pendingCleanupObserver = new ObserverCtor(() => {
            if (el.getAttribute('data-aria-hidden') !== 'true') {
              if (appOwnedAriaHiddenEls.has(el) && el.getAttribute('aria-hidden') !== 'true') {
                el.setAttribute('aria-hidden', 'true');
              }
              appOwnedAriaHiddenEls.delete(el);
              pendingCleanupObserver.disconnect();
            }
          });
          pendingCleanupObserver.observe(el, {
            attributes: true,
            attributeFilter: ['aria-hidden', 'data-aria-hidden'],
          });
          managedHostObservers.push(pendingCleanupObserver);
          continue;
        }
      }
      appOwnedAriaHiddenEls.delete(el);
    }
    return;
  }

  for (const el of appOwnedAriaHiddenEls) {
    if (el.getAttribute('aria-hidden') !== 'true') {
      el.setAttribute('aria-hidden', 'true');
    }
  }

  const revealedChain = new Set<Element>();
  const rootsToHideSiblingsUnder = new Set<Element>();
  const leafContentEls = new Set<Element>();
  const activeModal = getLastModalOverlay();

  for (const entry of exposedEntries) {
    const target = entry.contentEl;
    if (!target || !target.isConnected) continue;
    leafContentEls.add(target);

    let highestHiddenAncestor: Element | null = null;
    let bodyChildAncestor: Element | null = null;
    for (
      let el: Element | null = target;
      el && el !== document.body && el !== document.documentElement;
      el = el.parentElement
    ) {
      revealedChain.add(el);
      if (el.parentElement === document.body) {
        bodyChildAncestor = el;
      }
      if (
        el.getAttribute('aria-hidden') === 'true' &&
        el.getAttribute('data-aria-hidden') === 'true'
      ) {
        el.removeAttribute('aria-hidden');
        el.setAttribute('data-uis-revealed', 'true');
        managedRevealedEls.add(el);
        if (el !== target) {
          highestHiddenAncestor = el;
        }
      }
    }
    if (highestHiddenAncestor) {
      rootsToHideSiblingsUnder.add(highestHiddenAncestor);
    } else if (
      activeModal &&
      bodyChildAncestor &&
      bodyChildAncestor !== target &&
      !bodyChildAncestor.hasAttribute('data-radix-portal')
    ) {
      // Also mask siblings inside late-mounted shared hosts appended after modal open.
      rootsToHideSiblingsUnder.add(bodyChildAncestor);
    }
  }

  // Re-hide non-overlay siblings inside revealed shared portal hosts so background
  // controls inside the host remain inaccessible while the modal is active.
  for (const host of rootsToHideSiblingsUnder) {
    for (const el of revealedChain) {
      if (el !== host && !host.contains(el)) continue;
      if (leafContentEls.has(el)) continue;
      for (const child of Array.from(el.children)) {
        if (revealedChain.has(child)) continue;
        if (child.localName === 'script' || child.localName === 'style') continue;
        if (child.getAttribute('aria-hidden') === 'true') continue;
        child.setAttribute('aria-hidden', 'true');
        child.setAttribute('data-uis-hidden', 'true');
        managedHiddenEls.add(child);
      }
    }
    const ObserverCtor =
      host.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver;
    if (typeof ObserverCtor === 'function') {
      const observer = new ObserverCtor((mutations) => {
        if (releaseExternalAriaHidden(mutations)) {
          syncOverlayAriaVisibility();
        }
      });
      observer.observe(host, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-hidden', 'data-aria-hidden'],
        attributeOldValue: true,
      });
      managedHostObservers.push(observer);
    }
  }

  if (activeModal) {
    const ObserverCtor =
      document.body.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver;
    const bodyChildObserver =
      typeof ObserverCtor === 'function'
        ? new ObserverCtor((mutations) => {
            if (releaseExternalAriaHidden(mutations)) {
              syncOverlayAriaVisibility();
            }
          })
        : null;

    for (const child of Array.from(document.body.children)) {
      if (revealedChain.has(child)) continue;
      if (child.localName === 'script' || child.localName === 'style') continue;
      if (!child.matches(INTERACTIVE_CONTROL_SELECTOR) && hasLiveRegionDescendant(child)) {
        if (
          child.getAttribute('aria-hidden') === 'true' &&
          child.getAttribute('data-aria-hidden') === 'true'
        ) {
          child.removeAttribute('aria-hidden');
          child.setAttribute('data-uis-revealed', 'true');
          managedRevealedEls.add(child);
        }
        maskNonLiveDescendants(child, isLiveRegionEl(child), revealedChain);
      } else {
        maskElement(child);
      }
      bodyChildObserver?.observe(child, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-hidden', 'data-aria-hidden', 'role', 'tabindex', 'aria-live'],
        attributeOldValue: true,
      });
    }
    if (bodyChildObserver) {
      managedHostObservers.push(bodyChildObserver);
    }
    if (typeof ObserverCtor === 'function') {
      const bodyObserver = new ObserverCtor((mutations) => {
        if (mutations.some((mutation) => mutation.addedNodes.length > 0)) {
          syncOverlayAriaVisibility();
        }
      });
      bodyObserver.observe(document.body, { childList: true });
      managedHostObservers.push(bodyObserver);
    }
  }
}

interface OverlayControlValue {
  open: boolean;
  close: () => void;
  overlayId: symbol;
  parentId: symbol | null;
  ancestorIds: readonly symbol[];
  isModal: boolean;
  trapsFocus: boolean;
}

const OverlayParentContext = createContext<symbol | null>(null);
const OverlayParentChainContext = createContext<readonly symbol[]>([]);
const OverlayCloseContext = createContext<OverlayControlValue | null>(null);

/** Provider binding descendants to an enclosing overlay's registration ID and ancestor chain. */
export function OverlayParentProvider({
  value,
  children,
}: {
  value: symbol | null;
  children?: ReactNode;
}): ReactElement {
  const parentChain = useContext(OverlayParentChainContext);
  const nextChain = useMemo(
    () => (value ? [...parentChain, value] : parentChain),
    [parentChain, value],
  );
  return createElement(
    OverlayParentChainContext.Provider,
    { value: nextChain },
    createElement(OverlayParentContext.Provider, { value }, children),
  );
}

/** Reads the enclosing overlay's registration ID, or `null` at top level. */
export function useOverlayParentId(): symbol | null {
  return useContext(OverlayParentContext);
}

/** Provider exposing the enclosing overlay root's open state, close callback, and tree linkage. */
export function OverlayCloseProvider({
  value,
  children,
}: {
  value: { open: boolean; close: () => void; isModal?: boolean; trapsFocus?: boolean };
  children: ReactNode;
}): ReactElement {
  const parentId = useContext(OverlayParentContext);
  const parentChain = useContext(OverlayParentChainContext);
  const [overlayId] = useState(() => Symbol('overlay'));
  const isModal = value.isModal ?? false;
  const trapsFocus = value.trapsFocus ?? false;
  const ancestorIds = useMemo(() => [...parentChain, overlayId], [parentChain, overlayId]);
  const contextValue = useMemo<OverlayControlValue>(
    () => ({
      open: value.open,
      close: value.close,
      overlayId,
      parentId,
      ancestorIds,
      isModal,
      trapsFocus,
    }),
    [value.open, value.close, overlayId, parentId, ancestorIds, isModal, trapsFocus],
  );

  useLayoutEffect(() => {
    if (!value.open || !isModal) return;
    const entry = { id: overlayId, ancestorIds };
    // Insert ancestor modals below any already-mounted descendant modals so
    // the deepest active modal stays topmost regardless of commit order.
    const firstDescendantIdx = activeModalRoots.findIndex((item) =>
      item.ancestorIds.includes(overlayId),
    );
    if (firstDescendantIdx === -1) {
      activeModalRoots.push(entry);
    } else {
      activeModalRoots.splice(firstDescendantIdx, 0, entry);
    }
    notifyOverlayVisibility();

    return () => {
      const idx = activeModalRoots.findIndex((item) => item.id === overlayId);
      if (idx !== -1) {
        activeModalRoots.splice(idx, 1);
      }
      notifyOverlayVisibility();
    };
  }, [value.open, isModal, overlayId, ancestorIds]);

  return createElement(
    OverlayCloseContext.Provider,
    { value: contextValue },
    createElement(OverlayParentProvider, { value: overlayId }, children),
  );
}

/**
 * Places wrapper chrome inside a caller's `asChild` element so Radix `Slot`
 * still receives one element while keeping icons, indicators, grips, and close controls.
 */
export function injectSlotChildren(
  children: ReactNode,
  before?: ReactNode,
  after?: ReactNode,
): ReactNode {
  if (!isValidElement<{ children?: ReactNode }>(children)) {
    return children;
  }
  return cloneElement(children, undefined, before ?? null, children.props.children, after ?? null);
}

/** Reads the enclosing overlay root's open state, close callback, and tree linkage. */
export function useOverlayClose(): OverlayControlValue | null {
  return useContext(OverlayCloseContext);
}

/**
 * Resolves the default portal container synchronously (`document.body` in the
 * browser) so concurrent default-portaled and custom-portaled overlays mount in
 * the same React commit.
 */
export function getDefaultPortalContainer(): HTMLElement | undefined {
  return typeof document !== 'undefined' ? document.body : undefined;
}

/**
 * Tracks a portaled overlay node via callback ref while ignoring transient
 * detach/reattach pairs inside the same React commit so React 19 callback ref
 * cleanups never trigger re-render loops.
 */
export function useOverlayContentRef<T extends HTMLElement = HTMLDivElement>(): [
  T | null,
  RefCallback<T>,
] {
  const [contentEl, setContentEl] = useState<T | null>(null);
  const liveElRef = useRef<T | null>(null);
  const settledElRef = useRef<T | null>(null);
  const mountedRef = useRef(true);

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (liveElRef.current !== settledElRef.current) {
      settledElRef.current = liveElRef.current;
      setContentEl(liveElRef.current);
    }
  });

  const scheduleDetachCheck = useCallback(() => {
    queueMicrotask(() => {
      if (mountedRef.current && liveElRef.current !== settledElRef.current) {
        settledElRef.current = liveElRef.current;
        setContentEl(liveElRef.current);
      }
    });
  }, []);

  const attachRef = useCallback<RefCallback<T>>(
    (node) => {
      liveElRef.current = node;
      if (node !== null) {
        if (settledElRef.current !== node) {
          settledElRef.current = node;
          setContentEl(node);
        }
        return () => {
          liveElRef.current = null;
          scheduleDetachCheck();
        };
      }
      scheduleDetachCheck();
      return undefined;
    },
    [scheduleDetachCheck],
  );

  return [contentEl, attachRef];
}

/**
 * Merges an optional forwarded ref with an internal callback ref, preserving
 * React 19 ref cleanup functions without calling the forwarded ref with `null`
 * when a cleanup function was returned.
 */
export function useMergedRef<T>(
  forwardedRef: ForwardedRef<T>,
  localRef: RefCallback<T>,
): RefCallback<T> {
  return useCallback(
    (node: T | null) => {
      const localCleanup = localRef(node);
      let forwardedCleanup: (() => void) | void;
      if (typeof forwardedRef === 'function') {
        forwardedCleanup = forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
      if (node === null) {
        return undefined;
      }
      return () => {
        if (typeof localCleanup === 'function') {
          localCleanup();
        } else {
          localRef(null);
        }
        if (typeof forwardedCleanup === 'function') {
          forwardedCleanup();
        } else if (typeof forwardedRef === 'function') {
          forwardedRef(null);
        } else if (forwardedRef) {
          forwardedRef.current = null;
        }
      };
    },
    [forwardedRef, localRef],
  );
}

/**
 * Shared controlled/uncontrolled open-state bridge allowing UIS overlay roots to
 * expose a `close()` callback without changing Radix `Root` semantics.
 */
export function useControllableOpen(
  open: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChange: ((open: boolean) => void) | undefined,
) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(Boolean(defaultOpen));
  const isControlled = open !== undefined;
  const resolvedOpen = isControlled ? open : uncontrolledOpen;
  const onOpenChangeRef = useRef(onOpenChange);
  useLayoutEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  });

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChangeRef.current?.(next);
    },
    [isControlled],
  );

  const close = useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);

  return { resolvedOpen, handleOpenChange, close };
}

/**
 * Registers an active modal, drawer, menu, or popover in mounted `DismissableLayer`
 * order (keeping nested child overlays above their parent) and ensures nested
 * portal containers remain exposed to assistive technology when an enclosing
 * modal dialog hides siblings via `aria-hidden`.
 */
export function useRegisterOverlayEscape(
  onEscape: (event: KeyboardEvent) => void,
  enabled?: boolean,
  contentEl?: HTMLElement | null,
  portalContainer?: HTMLElement | null,
  explicitIdentity?: {
    id: symbol;
    parentId: symbol | null;
    isModal?: boolean;
    trapsFocus?: boolean;
  },
): void {
  const overlay = useOverlayClose();
  const contextParentId = useContext(OverlayParentContext);
  const [fallbackId] = useState(() => Symbol('overlay-fallback'));
  const id = explicitIdentity?.id ?? overlay?.overlayId ?? fallbackId;
  const parentId =
    explicitIdentity !== undefined
      ? explicitIdentity.parentId
      : overlay
        ? overlay.parentId
        : contextParentId;
  const isModal = explicitIdentity?.isModal ?? overlay?.isModal ?? false;
  const trapsFocus = explicitIdentity?.trapsFocus ?? overlay?.trapsFocus ?? false;
  const isEnabled = enabled ?? overlay?.open ?? true;
  const resolvedPortalKey = portalContainer ?? getDefaultPortalContainer() ?? null;
  const onEscapeRef = useRef(onEscape);
  useLayoutEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useLayoutEffect(() => {
    if (!isEnabled || !contentEl) return;

    const entry: ActiveOverlayEntry = {
      id,
      parentId,
      contentEl,
      isModal,
      trapsFocus,
      onEscape: (event) => onEscapeRef.current(event),
    };
    const descendants = collectOverlayDescendants(id);
    if (descendants.length > 0) {
      const descendantIds = new Set(descendants.map((item) => item.id));
      for (let i = activeOverlays.length - 1; i >= 0; i -= 1) {
        if (descendantIds.has(activeOverlays[i]!.id)) {
          activeOverlays.splice(i, 1);
        }
      }
      activeOverlays.push(entry, ...descendants);
    } else {
      activeOverlays.push(entry);
    }
    notifyOverlayVisibility();

    return () => {
      const index = activeOverlays.findIndex((item) => item.id === id);
      if (index !== -1) {
        activeOverlays.splice(index, 1);
      }
      notifyOverlayVisibility();
    };
  }, [id, parentId, isModal, trapsFocus, isEnabled, contentEl, resolvedPortalKey]);

  useEffect(() => {
    if (!isEnabled || !contentEl) return;
    syncOverlayAriaVisibility();
    syncModalFocusTrap();
    return () => {
      syncOverlayAriaVisibility();
      syncModalFocusTrap();
    };
  }, [id, parentId, isModal, trapsFocus, isEnabled, contentEl, resolvedPortalKey]);
}

/**
 * Forwards native `Escape` from an enclosing overlay to its topmost open
 * descendant overlay when one exists (for example, an open `Popover` inside a
 * `ResponsiveDialog`). Returns `true` when delegated.
 */
export function delegateEscapeToDescendant(
  overlayId: symbol | undefined,
  event: KeyboardEvent,
): boolean {
  if (!overlayId) return false;
  const descendants = collectOverlayDescendants(overlayId);
  const top = descendants[descendants.length - 1];
  if (!top) return false;
  top.onEscape(event);
  return true;
}

/**
 * Returns `true` when focus is already inside an open descendant overlay so an
 * enclosing modal mounting in the same commit does not steal initial focus.
 */
export function hasFocusedDescendantOverlay(overlayId: symbol | undefined): boolean {
  if (!overlayId || typeof document === 'undefined') return false;
  const active = document.activeElement;
  if (!(active instanceof Node)) return false;
  return collectOverlayDescendants(overlayId).some(
    (entry) => entry.contentEl !== null && entry.contentEl.contains(active),
  );
}

/**
 * Returns `true` when an active modal overlay exists outside `ancestorIds` so a
 * concurrent non-modal sibling overlay does not pull focus out of the active modal.
 */
export function isHiddenBehindActiveModal(
  overlayId: symbol | undefined,
  ancestorIds: readonly symbol[] | undefined,
): boolean {
  const lastModal = getLastActiveModal();
  if (!lastModal) return false;
  if (ancestorIds?.includes(lastModal.id)) return false;
  if (overlayId && lastModal.ancestorIds.includes(overlayId)) return false;
  return true;
}

/**
 * Reactively tracks whether a non-modal overlay is masked behind an active
 * unrelated modal so its Radix dismiss layer and focus scope suspend cleanly.
 */
export function useHiddenBehindActiveModal(
  whenNonModal: boolean,
  overlayId: symbol | undefined,
  ancestorIds: readonly symbol[] | undefined,
): boolean {
  const [hidden, setHidden] = useState(() =>
    whenNonModal ? isHiddenBehindActiveModal(overlayId, ancestorIds) : false,
  );

  useLayoutEffect(() => {
    const sync = () => {
      const next = whenNonModal ? isHiddenBehindActiveModal(overlayId, ancestorIds) : false;
      setHidden((prev) => (prev === next ? prev : next));
    };
    sync();
    visibilitySubscribers.add(sync);
    return () => {
      visibilitySubscribers.delete(sync);
    };
  }, [whenNonModal, overlayId, ancestorIds]);

  return whenNonModal ? hidden : false;
}

/**
 * Defers mounting a nested modal's Radix portal content by one effect flush
 * when its enclosing overlay mounts in the same React commit so the child
 * modal's FocusScope and DismissableLayer stack cleanly on top of the parent's.
 */
export function useWaitForParentOverlay(parentId: symbol | null | undefined): boolean {
  const [ready, setReady] = useState(
    () => !parentId || activeOverlays.some((entry) => entry.id === parentId),
  );

  useEffect(() => {
    setReady(true);
  }, []);

  return ready;
}

/**
 * Re-runs accessibility visibility cleanup right after an enclosing Radix
 * modal content subtree unmounts (including delayed `Presence` teardown).
 */
export function OverlayAriaSync(): null {
  useEffect(() => {
    return () => {
      syncOverlayAriaVisibility();
    };
  }, []);
  return null;
}

/**
 * Forwards `Escape` from a `Toast` or `Tooltip` layer to the topmost exposed
 * active overlay when one is open. Returns `true` when an overlay was present.
 */
export function dispatchEscapeToTopOverlay(event: KeyboardEvent): boolean {
  const exposed = getExposedOverlays();
  const top = exposed[exposed.length - 1] ?? activeOverlays[activeOverlays.length - 1];
  if (!top) return false;
  top.onEscape(event);
  return true;
}

/**
 * Captures the active element before a controlled dialog opens and returns an
 * `onCloseAutoFocus` handler (plus an unmount fallback) that restores focus to
 * `openerRefOverride` (when provided) or the captured opener on close/unmount.
 */
export function useRestoreOpenerFocus(
  open: boolean,
  openerRefOverride?: RefObject<HTMLElement | null>,
): (event?: Event) => void {
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  if (open && !wasOpenRef.current && typeof document !== 'undefined') {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      openerRef.current = active;
    }
  }

  useLayoutEffect(() => {
    wasOpenRef.current = open;
  }, [open]);

  const restoreFocus = useCallback(
    (event?: Event) => {
      const opener = openerRefOverride?.current ?? openerRef.current;
      if (opener && opener.isConnected) {
        event?.preventDefault();
        opener.focus();
      }
    },
    [openerRefOverride],
  );

  useEffect(() => {
    if (!open) return;
    return () => {
      const opener = openerRefOverride?.current ?? openerRef.current;
      queueMicrotask(() => {
        if (
          opener &&
          opener.isConnected &&
          (document.activeElement === null || document.activeElement === document.body)
        ) {
          opener.focus();
        }
      });
    };
  }, [open, openerRefOverride]);

  return restoreFocus;
}
