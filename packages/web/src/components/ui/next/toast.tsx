import * as ToastPrimitive from '@radix-ui/react-toast';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { type ReactElement, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import {
  dispatchEscapeToTopOverlay,
  stopOverlayKeyPropagation,
  useHasActiveModal,
} from './overlay-keys';

/** Semantic notification severity supported by `toast`. */
export type ToastTone = 'success' | 'error';

/** Options accepted by the imperative `toast()` dispatcher. */
export interface ToastOptions {
  /** Primary notification heading. */
  title: string;
  /** Optional supporting detail line. */
  description?: string;
  /** Semantic severity (`'success'` polite announcement, `'error'` assertive). */
  tone?: ToastTone;
  /** Auto-dismiss delay in milliseconds (default: `5000`). */
  duration?: number;
}

/** Options accepted by `toast.success` and `toast.error` shorthands. */
export type ToastShorthandOptions = Omit<ToastOptions, 'title' | 'tone'>;

interface ToastEntry {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  duration: number;
}

const DEFAULT_TOAST_DURATION_MS = 5000;

let nextToastSequence = 0;
let currentToasts: ToastEntry[] = [];
const listeners = new Set<() => void>();
const beforeDismissListeners = new Set<(removedIds: Set<string>, remainingCount: number) => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function notifyBeforeDismiss(removedIds: Set<string>, remainingCount: number): void {
  for (const listener of beforeDismissListeners) {
    listener(removedIds, remainingCount);
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ToastEntry[] {
  return currentToasts;
}

function pushToast({
  title,
  description,
  tone = 'success',
  duration = DEFAULT_TOAST_DURATION_MS,
}: ToastOptions): string {
  const id = `toast-${++nextToastSequence}`;
  currentToasts = [...currentToasts, { id, title, description, tone, duration }];
  emit();
  return id;
}

function dismissToast(id?: string): void {
  if (id === undefined) {
    if (currentToasts.length === 0) return;
    notifyBeforeDismiss(new Set(currentToasts.map((entry) => entry.id)), 0);
    currentToasts = [];
    emit();
    return;
  }
  const filtered = currentToasts.filter((entry) => entry.id !== id);
  if (filtered.length !== currentToasts.length) {
    notifyBeforeDismiss(new Set([id]), filtered.length);
    currentToasts = filtered;
    emit();
  }
}

/**
 * Imperative toast notification dispatcher backed by Radix `Toast` (`duration`
 * defaults to `5000ms`).
 */
export const toast = Object.assign(pushToast, {
  success: (title: string, options?: ToastShorthandOptions): string =>
    pushToast({ ...options, title, tone: 'success' }),
  error: (title: string, options?: ToastShorthandOptions): string =>
    pushToast({ ...options, title, tone: 'error' }),
  dismiss: dismissToast,
});

/**
 * Root Radix `Toast` viewport and notification stack styled strictly with local
 * Tailwind classes and semantic tokens (no external CSS stylesheet bundle).
 */
export function Toaster(): ReactElement {
  const t = useT();
  const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const hasActiveModal = useHasActiveModal();
  const viewportRef = useRef<HTMLOListElement>(null);
  const lastExternalFocusRef = useRef<HTMLElement | null>(null);
  const focusRecoveryRef = useRef<'external' | 'viewport' | null>(null);

  useEffect(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      active !== document.documentElement &&
      !viewportRef.current?.contains(active)
    ) {
      lastExternalFocusRef.current = active;
    }

    const onFocusIn = (event: FocusEvent): void => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const viewport = viewportRef.current;
      if (viewport && (viewport === target || viewport.contains(target))) {
        const related = event.relatedTarget;
        if (
          related instanceof HTMLElement &&
          related !== document.body &&
          related !== document.documentElement &&
          !viewport.contains(related)
        ) {
          lastExternalFocusRef.current = related;
        }
        return;
      }
      if (target !== document.body && target !== document.documentElement) {
        lastExternalFocusRef.current = target;
      }
    };

    const onBeforeDismiss = (removedIds: Set<string>, remainingCount: number): void => {
      const viewport = viewportRef.current;
      const active = document.activeElement;
      if (!viewport || !(active instanceof HTMLElement)) return;
      if (viewport !== active && !viewport.contains(active)) return;
      if (remainingCount === 0) {
        focusRecoveryRef.current = 'external';
        return;
      }
      const toastEl = active.closest<HTMLElement>('[data-toast-id]');
      const activeToastId = toastEl?.dataset.toastId;
      if (active === viewport || (activeToastId !== undefined && removedIds.has(activeToastId))) {
        focusRecoveryRef.current = 'viewport';
      }
    };

    beforeDismissListeners.add(onBeforeDismiss);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      beforeDismissListeners.delete(onBeforeDismiss);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);

  useLayoutEffect(() => {
    const recovery = focusRecoveryRef.current;
    if (!recovery) return;
    focusRecoveryRef.current = null;
    const active = document.activeElement;
    const viewport = viewportRef.current;
    const activeOnPage =
      active instanceof HTMLElement &&
      active !== document.body &&
      active !== document.documentElement &&
      (!viewport || !viewport.contains(active));
    const activeInSurvivingToast =
      active instanceof HTMLElement &&
      active !== viewport &&
      Boolean(viewport?.contains(active)) &&
      active.closest('[data-slot="toast"]') !== null;
    // Preserve focus if the same batch already moved it to a page control or surviving toast.
    if (activeOnPage || activeInSurvivingToast) return;
    if (items.length === 0) {
      const target = lastExternalFocusRef.current;
      if (target && target.isConnected) {
        target.focus();
      }
      return;
    }
    if (!viewport) return;
    const nextTarget = viewport.querySelector<HTMLElement>(
      '[data-slot="toast"] button, [data-slot="toast"]',
    );
    if (nextTarget) {
      nextTarget.focus();
    } else {
      viewport.focus();
    }
  }, [items]);

  return (
    <ToastPrimitive.Provider
      label={t('toast.providerLabel')}
      duration={DEFAULT_TOAST_DURATION_MS}
      swipeDirection="right"
    >
      {items.map((item) => (
        <ToastPrimitive.Root
          key={item.id}
          open={true}
          duration={item.duration}
          // Map error to foreground (assertive) and success to background (polite) so
          // Radix's single built-in announcer handles live-region speech once.
          type={item.tone === 'error' ? 'foreground' : 'background'}
          onOpenChange={(open) => {
            if (!open) dismissToast(item.id);
          }}
          onEscapeKeyDown={(event) => {
            // Delegate Escape to an active overlay only when one is open; otherwise
            // allow standalone Escape to reach underlying listeners such as Lightbox.
            if (dispatchEscapeToTopOverlay(event)) {
              stopOverlayKeyPropagation(event);
              event.preventDefault();
            }
          }}
          data-slot="toast"
          data-toast-id={item.id}
          data-tone={item.tone}
          className={cn(
            'pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-lg border bg-card p-4 pr-9 text-card-foreground shadow-popover transition-all motion-reduce:transition-none md:w-96',
            item.tone === 'error' ? 'border-destructive' : 'border-border',
          )}
        >
          {item.tone === 'error' ? (
            <AlertCircle
              className="mt-0.5 size-4 shrink-0 text-destructive-text"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-text" aria-hidden="true" />
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <ToastPrimitive.Title className="text-sm font-medium text-foreground">
              {item.title}
            </ToastPrimitive.Title>
            {item.description && (
              <ToastPrimitive.Description className="text-xs text-muted-foreground">
                {item.description}
              </ToastPrimitive.Description>
            )}
          </div>

          <ToastPrimitive.Close
            aria-label={t('common.close')}
            className="absolute top-3 right-3 inline-flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
          >
            <X className="size-3.5" aria-hidden="true" />
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}

      <ToastPrimitive.Viewport
        ref={viewportRef}
        data-slot="toast-viewport"
        hotkey={items.length > 0 && !hasActiveModal ? ['F8'] : []}
        label={
          items.length > 0 && !hasActiveModal ? t('toast.viewportLabel') : t('toast.providerLabel')
        }
        className="pointer-events-none fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 flex max-h-screen flex-col gap-2 outline-none md:inset-x-auto md:right-6 md:bottom-6 md:w-96"
      />
    </ToastPrimitive.Provider>
  );
}
