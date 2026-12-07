import {
  createContext,
  createElement,
  type ForwardedRef,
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
  onEscape: (event: KeyboardEvent) => void;
}

const activeOverlays: ActiveOverlayEntry[] = [];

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

interface OverlayControlValue {
  open: boolean;
  close: () => void;
  overlayId: symbol;
  parentId: symbol | null;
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
  value: { open: boolean; close: () => void };
  children: ReactNode;
}): ReactElement {
  const parentId = useContext(OverlayParentContext);
  const [overlayId] = useState(() => Symbol('overlay'));
  const contextValue = useMemo<OverlayControlValue>(
    () => ({ open: value.open, close: value.close, overlayId, parentId }),
    [value.open, value.close, overlayId, parentId],
  );

  return createElement(
    OverlayCloseContext.Provider,
    { value: contextValue },
    createElement(OverlayParentContext.Provider, { value: overlayId }, children),
  );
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

/** Merges an optional forwarded ref with an internal node setter, preserving React 19 ref cleanup. */
export function useMergedRef<T>(
  forwardedRef: ForwardedRef<T>,
  onNode: (node: T | null) => void,
): RefCallback<T> {
  const forwardedRefLatest = useRef(forwardedRef);
  useLayoutEffect(() => {
    forwardedRefLatest.current = forwardedRef;
  });
  const onNodeLatest = useRef(onNode);
  useLayoutEffect(() => {
    onNodeLatest.current = onNode;
  });

  return useCallback((node: T | null) => {
    onNodeLatest.current(node);
    const current = forwardedRefLatest.current;
    let cleanup: (() => void) | void;
    if (typeof current === 'function') {
      cleanup = current(node);
    } else if (current) {
      current.current = node;
    }
    return () => {
      onNodeLatest.current(null);
      if (typeof cleanup === 'function') {
        cleanup();
      } else if (typeof current === 'function') {
        current(null);
      } else if (current) {
        current.current = null;
      }
    };
  }, []);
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
  explicitIdentity?: { id: symbol; parentId: symbol | null },
): void {
  const overlay = useOverlayClose();
  const contextParentId = useContext(OverlayParentContext);
  const [fallbackId] = useState(() => Symbol('overlay-fallback'));
  const id = explicitIdentity?.id ?? overlay?.overlayId ?? fallbackId;
  const parentId =
    explicitIdentity !== undefined
      ? explicitIdentity.parentId
      : (overlay?.parentId ?? contextParentId);
  const isEnabled =
    (enabled ?? overlay?.open ?? true) && contentEl !== null && contentEl !== undefined;
  const onEscapeRef = useRef(onEscape);
  useLayoutEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useEffect(() => {
    if (!isEnabled || !contentEl) return;
    // Unhide portal-host ancestors marked by Radix's aria-hidden hideOthers()
    // so focused elements inside a nested custom-portaled overlay stay reachable.
    const revealed: HTMLElement[] = [];
    for (
      let el = contentEl.parentElement;
      el && el !== document.body && el !== document.documentElement;
      el = el.parentElement
    ) {
      if (
        el.getAttribute('aria-hidden') === 'true' &&
        el.getAttribute('data-aria-hidden') === 'true'
      ) {
        el.removeAttribute('aria-hidden');
        revealed.push(el);
      }
    }

    const entry: ActiveOverlayEntry = {
      id,
      parentId,
      contentEl,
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

    return () => {
      const index = activeOverlays.findIndex((item) => item.id === id);
      if (index !== -1) {
        activeOverlays.splice(index, 1);
      }
      for (const el of revealed) {
        if (el.isConnected && el.getAttribute('data-aria-hidden') === 'true') {
          el.setAttribute('aria-hidden', 'true');
        }
      }
    };
  }, [id, parentId, isEnabled, contentEl]);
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
