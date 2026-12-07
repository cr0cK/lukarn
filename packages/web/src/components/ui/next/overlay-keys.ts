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
  onEscape: (event: KeyboardEvent) => void;
}

const activeOverlays: ActiveOverlayEntry[] = [];
const managedHiddenEls = new Set<HTMLElement>();
const managedRevealedEls = new Set<HTMLElement>();
const managedHostObservers: MutationObserver[] = [];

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

function syncOverlayAriaVisibility(): void {
  for (const observer of managedHostObservers) {
    observer.disconnect();
  }
  managedHostObservers.length = 0;

  for (const el of managedHiddenEls) {
    if (el.isConnected && el.getAttribute('data-uis-hidden') === 'true') {
      el.removeAttribute('aria-hidden');
      el.removeAttribute('data-uis-hidden');
    }
  }
  managedHiddenEls.clear();

  for (const el of managedRevealedEls) {
    if (el.isConnected) {
      el.removeAttribute('data-uis-revealed');
      if (el.getAttribute('data-aria-hidden') === 'true') {
        el.setAttribute('aria-hidden', 'true');
      }
    }
  }
  managedRevealedEls.clear();

  const topmost = activeOverlays[activeOverlays.length - 1];
  if (!topmost || typeof document === 'undefined') return;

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
  const branchEntries = [...(rootEntry ? [rootEntry] : []), ...collectOverlayDescendants(rootId)];

  let deepestModalIndex = -1;
  for (let i = 0; i < branchEntries.length; i += 1) {
    if (branchEntries[i]!.isModal) {
      deepestModalIndex = i;
    }
  }
  const exposedEntries =
    deepestModalIndex !== -1 ? branchEntries.slice(deepestModalIndex) : branchEntries;

  const revealedChain = new Set<HTMLElement>();
  const rootsToHideSiblingsUnder = new Set<HTMLElement>();
  const leafContentEls = new Set<HTMLElement>();

  for (const entry of exposedEntries) {
    const target = entry.contentEl;
    if (!target || !target.isConnected) continue;
    leafContentEls.add(target);

    let highestHiddenAncestor: HTMLElement | null = null;
    for (
      let el: HTMLElement | null = target;
      el && el !== document.body && el !== document.documentElement;
      el = el.parentElement
    ) {
      revealedChain.add(el);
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
    }
  }

  // Re-hide non-overlay siblings inside revealed shared portal hosts so background
  // controls inside the host remain inaccessible while the modal is active.
  for (const host of rootsToHideSiblingsUnder) {
    for (const el of revealedChain) {
      if (el !== host && !host.contains(el)) continue;
      if (leafContentEls.has(el)) continue;
      for (const child of Array.from(el.children)) {
        if (!(child instanceof HTMLElement)) continue;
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
        if (mutations.some((mutation) => mutation.addedNodes.length > 0)) {
          syncOverlayAriaVisibility();
        }
      });
      observer.observe(host, { childList: true, subtree: true });
      managedHostObservers.push(observer);
    }
  }
}

interface OverlayControlValue {
  open: boolean;
  close: () => void;
  overlayId: symbol;
  parentId: symbol | null;
  isModal: boolean;
}

const OverlayParentContext = createContext<symbol | null>(null);
const OverlayCloseContext = createContext<OverlayControlValue | null>(null);

/** Provider binding descendants to an enclosing overlay's registration ID. */
export const OverlayParentProvider = OverlayParentContext.Provider;

/** Reads the enclosing overlay's registration ID, or `null` at top level. */
export function useOverlayParentId(): symbol | null {
  return useContext(OverlayParentContext);
}

/** Provider exposing the enclosing overlay root's open state, close callback, and tree linkage. */
export function OverlayCloseProvider({
  value,
  children,
}: {
  value: { open: boolean; close: () => void; isModal?: boolean };
  children: ReactNode;
}): ReactElement {
  const parentId = useContext(OverlayParentContext);
  const [overlayId] = useState(() => Symbol('overlay'));
  const isModal = value.isModal ?? false;
  const contextValue = useMemo<OverlayControlValue>(
    () => ({ open: value.open, close: value.close, overlayId, parentId, isModal }),
    [value.open, value.close, overlayId, parentId, isModal],
  );

  return createElement(
    OverlayCloseContext.Provider,
    { value: contextValue },
    createElement(OverlayParentContext.Provider, { value: overlayId }, children),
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
  explicitIdentity?: { id: symbol; parentId: symbol | null; isModal?: boolean },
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
  const isEnabled = enabled ?? overlay?.open ?? true;
  const resolvedPortalKey = portalContainer ?? getDefaultPortalContainer() ?? null;
  const onEscapeRef = useRef(onEscape);
  useLayoutEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useEffect(() => {
    if (!isEnabled || !contentEl) return;

    const entry: ActiveOverlayEntry = {
      id,
      parentId,
      contentEl,
      isModal,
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
    syncOverlayAriaVisibility();

    return () => {
      const index = activeOverlays.findIndex((item) => item.id === id);
      if (index !== -1) {
        activeOverlays.splice(index, 1);
      }
      syncOverlayAriaVisibility();
    };
  }, [id, parentId, isModal, isEnabled, contentEl, resolvedPortalKey]);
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
 * Forwards `Escape` from a `Toast` or `Tooltip` layer to the topmost active
 * overlay when one is open. Returns `true` when an overlay was present.
 */
export function dispatchEscapeToTopOverlay(event: KeyboardEvent): boolean {
  const top = activeOverlays[activeOverlays.length - 1];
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
