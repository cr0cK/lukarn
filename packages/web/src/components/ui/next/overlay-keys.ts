import {
  createContext,
  type ForwardedRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefCallback,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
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
  onEscape: (event: KeyboardEvent) => void;
}

const activeOverlays: ActiveOverlayEntry[] = [];

interface OverlayControlValue {
  open: boolean;
  close: () => void;
}

const OverlayCloseContext = createContext<OverlayControlValue | null>(null);

/** Provider exposing the enclosing overlay root's open state and close callback. */
export const OverlayCloseProvider = OverlayCloseContext.Provider;

/** Reads the enclosing overlay root's open state and close callback. */
export function useOverlayClose(): OverlayControlValue | null {
  return useContext(OverlayCloseContext);
}

/** Merges an optional forwarded ref with an internal node setter using a stable callback identity. */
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
    if (typeof current === 'function') {
      current(node);
    } else if (current) {
      current.current = node;
    }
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
 * order so an active `Toast` or `Tooltip` delegates `Escape` to the exact layer
 * Radix considers topmost.
 */
export function useRegisterOverlayEscape(
  onEscape: (event: KeyboardEvent) => void,
  enabled?: boolean,
  contentEl?: HTMLElement | null,
): void {
  const overlay = useOverlayClose();
  const isEnabled = (enabled ?? overlay?.open ?? true) && contentEl !== null;
  const onEscapeRef = useRef(onEscape);
  useLayoutEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useEffect(() => {
    if (!isEnabled) return;
    const id = Symbol('overlay');
    activeOverlays.push({
      id,
      onEscape: (event) => onEscapeRef.current(event),
    });
    return () => {
      const index = activeOverlays.findIndex((item) => item.id === id);
      if (index !== -1) {
        activeOverlays.splice(index, 1);
      }
    };
  }, [isEnabled, contentEl]);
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
