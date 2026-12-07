import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { type ReactElement, type ReactNode, type RefObject, useState } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from './dialog';
import {
  delegateEscapeToDescendant,
  hasDescendantOverlay,
  hasFocusedDescendantOverlay,
  OverlayAriaSync,
  OverlayParentProvider,
  stopOverlayKeyPropagation,
  useOverlayContentRef,
  useOverlayParentId,
  useRegisterOverlayEscape,
  useRestoreOpenerFocus,
  useStablePortalHost,
  useWaitForParentOverlay,
} from './overlay-keys';

/** Props accepted by the Tier 3 `ResponsiveDialog` modal / bottom-sheet pattern. */
export interface ResponsiveDialogProps {
  /** Controlled open state (defaults to `true` for conditionally mounted callers). */
  open?: boolean;
  /** Accessible dialog title (`<h3>`). */
  title: string;
  /** Optional rich subtitle rendered below the title. */
  description?: ReactNode;
  /** Called when the dialog dismisses via Escape, backdrop click, or the close button. */
  onClose: () => void;
  /** Scrollable dialog body. */
  children: ReactNode;
  /** Optional sticky footer bar for action buttons. */
  footer?: ReactNode;
  /** Desktop max-width utility class (default: `'md:max-w-lg'`). */
  maxWidthClass?: string;
  /** Optional portal mount target. */
  portalContainer?: HTMLElement | null;
  /** Optional explicit opener element to restore focus to upon close. */
  openerRef?: RefObject<HTMLElement | null>;
}

/**
 * Single-tree responsive dialog rendering as a bottom sheet below `md` and a
 * centered modal from `md` upwards via pure CSS so crossing `md` never unmounts
 * form state, drafts, or active focus.
 */
export function ResponsiveDialog({
  open = true,
  title,
  description,
  onClose,
  children,
  footer,
  maxWidthClass = 'md:max-w-lg',
  portalContainer,
  openerRef,
}: ResponsiveDialogProps): ReactElement {
  const t = useT();
  const hasDescription = description !== undefined && description !== null && description !== false;
  const restoreOpenerFocus = useRestoreOpenerFocus(open, openerRef);
  const parentId = useOverlayParentId();
  const [overlayId] = useState(() => Symbol('responsive-dialog'));
  const parentOverlayReady = useWaitForParentOverlay(parentId);
  const [contentEl, attachContentRef] = useOverlayContentRef<HTMLDivElement>();
  const { host: portalHost, bridge: portalBridge } = useStablePortalHost(
    portalContainer,
    open && parentOverlayReady,
  );

  useRegisterOverlayEscape(
    (event) => {
      if (!event.defaultPrevented && open) {
        onClose();
      }
    },
    open && parentOverlayReady,
    contentEl,
    portalContainer,
    { id: overlayId, parentId, isModal: true, trapsFocus: true },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      {portalBridge}
      {parentOverlayReady ? (
        <DialogPortal container={portalHost}>
          <DialogOverlay />
          <DialogPrimitive.Content
            ref={attachContentRef}
            data-slot="responsive-dialog"
            aria-describedby={undefined}
            onOpenAutoFocus={(event) => {
              if (hasDescendantOverlay(overlayId) || hasFocusedDescendantOverlay(overlayId)) {
                event.preventDefault();
              }
            }}
            onCloseAutoFocus={restoreOpenerFocus}
            onEscapeKeyDown={(event) => {
              stopOverlayKeyPropagation(event);
              if (delegateEscapeToDescendant(overlayId, event)) {
                event.preventDefault();
              }
            }}
            className={cn(
              'fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-lg border-t border-border bg-card pb-[env(safe-area-inset-bottom)] text-card-foreground shadow-dialog outline-none motion-reduce:transition-none md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-h-[85dvh] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg md:border md:pb-0',
              maxWidthClass,
            )}
          >
            <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
              <OverlayAriaSync />
              <span className="h-1 w-9 rounded-full bg-border" />
            </div>

            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <DialogTitle asChild>
                  <h3 className="text-base leading-snug font-semibold tracking-tight text-foreground">
                    {title}
                  </h3>
                </DialogTitle>
                {hasDescription && (
                  <DialogDescription asChild>
                    <div className="mt-1 text-sm text-muted-foreground">{description}</div>
                  </DialogDescription>
                )}
              </div>
              <DialogClose
                aria-label={t('common.close')}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
              >
                <X className="size-4" aria-hidden="true" />
              </DialogClose>
            </header>

            <OverlayParentProvider value={overlayId}>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
                {children}
              </div>

              {footer && (
                <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-tint px-5 py-3.5">
                  {footer}
                </footer>
              )}
            </OverlayParentProvider>
          </DialogPrimitive.Content>
        </DialogPortal>
      ) : null}
    </Dialog>
  );
}
