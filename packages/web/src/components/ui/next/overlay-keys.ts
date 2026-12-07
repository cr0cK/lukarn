import {
  createContext,
  createElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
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
  depth: number;
  onEscape: (event: KeyboardEvent) => void;
}

const activeOverlays: ActiveOverlayEntry[] = [];

interface OverlayControlValue {
  open: boolean;
  close: () => void;
  depth: number;
}

const OverlayDepthContext = createContext(0);
const OverlayCloseContext = createContext<OverlayControlValue | null>(null);

/** Provider exposing the enclosing overlay root's open state, close callback, and nesting depth. */
export function OverlayCloseProvider({
  value,
  children,
}: {
  value: { open: boolean; close: () => void };
  children: ReactNode;
}): ReactElement {
  const depth = useContext(OverlayDepthContext);
  const contextValue = useMemo<OverlayControlValue>(
    () => ({ open: value.open, close: value.close, depth }),
    [value.open, value.close, depth],
  );

  return createElement(
    OverlayCloseContext.Provider,
    { value: contextValue },
    createElement(OverlayDepthContext.Provider, { value: depth + 1 }, children),
  );
}

/** Reads the enclosing overlay root's open state and close callback. */
export function useOverlayClose(): OverlayControlValue | null {
  return useContext(OverlayCloseContext);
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
 * Registers an active modal, drawer, menu, or popover so a subsequently mounted
 * `Toast` or `Tooltip` layer delegates `Escape` back to the topmost overlay
 * instead of hijacking Escape priority.
 */
export function useRegisterOverlayEscape(
  onEscape: (event: KeyboardEvent) => void,
  enabled?: boolean,
  layerKey?: unknown,
): void {
  const overlay = useOverlayClose();
  const fallbackDepth = useContext(OverlayDepthContext);
  const depth = overlay?.depth ?? fallbackDepth;
  const isEnabled = enabled ?? overlay?.open ?? true;
  // Normalize omitted/null/document.body portal targets to one stable identity
  // so no-op portal prop changes (`undefined` <-> `null`) never reorder the stack.
  const resolvedLayerKey = layerKey ?? (typeof document !== 'undefined' ? document.body : null);
  const onEscapeRef = useRef(onEscape);
  useLayoutEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useEffect(() => {
    if (!isEnabled) return;
    const id = Symbol('overlay');
    activeOverlays.push({
      id,
      depth,
      onEscape: (event) => onEscapeRef.current(event),
    });
    return () => {
      const index = activeOverlays.findIndex((entry) => entry.id === id);
      if (index !== -1) {
        activeOverlays.splice(index, 1);
      }
    };
  }, [isEnabled, depth, resolvedLayerKey]);
}

/**
 * Forwards `Escape` from a `Toast` or `Tooltip` layer to the deepest/topmost
 * active overlay when one is open. Returns `true` when an overlay was present.
 */
export function dispatchEscapeToTopOverlay(event: KeyboardEvent): boolean {
  let top: ActiveOverlayEntry | undefined;
  for (const entry of activeOverlays) {
    if (!top || entry.depth >= top.depth) {
      top = entry;
    }
  }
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
