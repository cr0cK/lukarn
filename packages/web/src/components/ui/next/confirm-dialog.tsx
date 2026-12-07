import { Loader2 } from 'lucide-react';
import { type ReactElement, type ReactNode, useLayoutEffect, useRef } from 'react';
import { useT } from '@/lib/i18n';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './alert-dialog';
import { useRestoreOpenerFocus } from './overlay-keys';

/** Props accepted by the composed `ConfirmDialog` confirmation modal. */
export interface ConfirmDialogProps {
  /** Controlled open state. */
  open: boolean;
  /** Called when the user cancels or presses Escape while idle. */
  onOpenChange: (open: boolean) => void;
  /** Accessible title naming the affected object or action. */
  title: string;
  /** Optional summary text describing the consequence. */
  description?: ReactNode;
  /** Optional rich consequence details or prerequisite links. */
  children?: ReactNode;
  /** Label on the confirmation action button. */
  confirmLabel: string;
  /** Optional override for the cancellation button label (defaults to `common.cancel`). */
  cancelLabel?: string;
  /** Confirmation button emphasis (default: `'destructive'`). */
  variant?: 'destructive' | 'primary';
  /** Locks Cancel, Escape, and action buttons while an async mutation is settling. */
  pending?: boolean;
  /** Label shown inside the action button while `pending` is true. */
  busyLabel?: string;
  /** Disables confirmation when a prerequisite must be resolved first. */
  confirmDisabled?: boolean;
  /** Inline failure message kept visible for retry or cancellation. */
  error?: string | null;
  /** Invoked when the user clicks Confirm; the caller owns closing `open` after settlement. */
  onConfirm: () => void;
}

function isControlDisabled(element: Element): boolean {
  if ('disabled' in element && Boolean((element as HTMLButtonElement).disabled)) {
    return true;
  }
  try {
    return element.matches(':disabled');
  } catch {
    return Boolean(element.closest('fieldset[disabled]'));
  }
}

/**
 * Controlled confirmation dialog with Cancel-first initial focus, idle-only Escape
 * dismissal, pending interaction lock, and persistent inline error display.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel,
  variant = 'destructive',
  pending = false,
  busyLabel,
  confirmDisabled = false,
  error,
  onConfirm,
}: ConfirmDialogProps): ReactElement {
  const t = useT();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const restoreOpenerFocus = useRestoreOpenerFocus(open);

  useLayoutEffect(() => {
    if (!open) return;
    const content = contentRef.current;
    if (!content) return;
    const active = document.activeElement;
    const focusLostToBody =
      active === null || active === document.body || active === document.documentElement;
    const focusOnDisabledInnerControl =
      active instanceof HTMLElement && content.contains(active) && isControlDisabled(active);

    if (focusLostToBody || focusOnDisabledInnerControl) {
      if (!pending && cancelRef.current && !isControlDisabled(cancelRef.current)) {
        cancelRef.current.focus();
      } else {
        content.focus();
      }
      return;
    }

    if (
      !pending &&
      active === content &&
      cancelRef.current &&
      !isControlDisabled(cancelRef.current)
    ) {
      cancelRef.current.focus();
    }
  }, [open, pending, confirmDisabled]);

  const handleOpenChange = (nextOpen: boolean): void => {
    if (pending && !nextOpen) return;
    onOpenChange(nextOpen);
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent
        ref={contentRef}
        tabIndex={-1}
        data-pending={pending ? 'true' : undefined}
        onOpenAutoFocus={(event) => {
          // Focus Cancel rather than Confirm or links inside `children` so a
          // reflexive Enter never triggers a destructive mutation. If Cancel is
          // disabled because `pending` is already true on open, trap focus on
          // the modal container rather than leaving it on the opener.
          event.preventDefault();
          if (cancelRef.current && !cancelRef.current.disabled) {
            cancelRef.current.focus();
          } else {
            contentRef.current?.focus();
          }
        }}
        onCloseAutoFocus={restoreOpenerFocus}
        onEscapeKeyDown={(event) => {
          if (pending) {
            event.preventDefault();
          }
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>

        {children && <div className="space-y-2 text-sm text-muted-foreground">{children}</div>}

        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive bg-destructive-soft px-3 py-2 text-sm text-destructive-text"
          >
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} disabled={pending}>
            {cancelLabel ?? t('common.cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            variant={variant}
            disabled={pending || confirmDisabled}
            aria-busy={pending || undefined}
            onClick={(event) => {
              // Prevent Radix AlertDialogAction from auto-closing before async
              // mutations settle; caller closes `open` upon success.
              event.preventDefault();
              if (!pending && !confirmDisabled) {
                onConfirm();
              }
            }}
          >
            {pending && (
              <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            )}
            {pending
              ? (busyLabel ??
                (variant === 'destructive' ? t('confirm.deleting') : t('common.saving')))
              : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
