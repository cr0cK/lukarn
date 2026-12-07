import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type HTMLAttributes,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import {
  delegateEscapeToDescendant,
  hasDescendantOverlay,
  hasFocusedDescendantOverlay,
  injectSlotChildren,
  OverlayAriaSync,
  OverlayCloseProvider,
  stopOverlayKeyPropagation,
  useControllableOpen,
  useMergedRef,
  useOverlayClose,
  useOverlayContentRef,
  useRegisterOverlayEscape,
  useStablePortalHost,
  useWaitForParentOverlay,
} from './overlay-keys';

/** Props accepted by `Dialog`. */
export type DialogProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Root>;

/** Root modal state controller built on `@radix-ui/react-dialog`. */
export function Dialog({
  open,
  defaultOpen,
  onOpenChange,
  modal = true,
  ...props
}: DialogProps): ReactElement {
  const { resolvedOpen, handleOpenChange, close } = useControllableOpen(
    open,
    defaultOpen,
    onOpenChange,
  );
  return (
    <OverlayCloseProvider value={{ open: resolvedOpen, close, isModal: modal, trapsFocus: modal }}>
      <DialogPrimitive.Root
        open={resolvedOpen}
        onOpenChange={handleOpenChange}
        modal={modal}
        {...props}
      />
    </OverlayCloseProvider>
  );
}

/** Trigger element opening a `Dialog`. */
export const DialogTrigger = DialogPrimitive.Trigger;

/** Portal container for `DialogContent` and `DialogOverlay`. */
export const DialogPortal = DialogPrimitive.Portal;

/** Button or element closing the enclosing `Dialog`. */
export const DialogClose = DialogPrimitive.Close;

/** Props accepted by `DialogOverlay`. */
export type DialogOverlayProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>;

/** Modal backdrop rendered with the semantic `--color-scrim` token. */
export const DialogOverlay = forwardRef<
  ComponentRef<typeof DialogPrimitive.Overlay>,
  DialogOverlayProps
>(function DialogOverlay({ className, ...props }, ref): ReactElement {
  return (
    <DialogPrimitive.Overlay
      ref={ref}
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-scrim transition-opacity motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
});

/** Props accepted by `DialogContent`. */
export interface DialogContentProps extends ComponentPropsWithoutRef<
  typeof DialogPrimitive.Content
> {
  /** Optional portal mount target (e.g. Lightbox's `.theme-dark` container). */
  portalContainer?: HTMLElement | null;
  /** Shows the top-right close icon button (default: `true`). */
  showCloseButton?: boolean;
}

/**
 * Centered modal surface with focus trap, Escape/backdrop dismissal, semantic
 * `--shadow-dialog` elevation, and optional localized close button.
 */
export const DialogContent = forwardRef<
  ComponentRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(function DialogContent(
  {
    className,
    children,
    portalContainer,
    showCloseButton = true,
    asChild = false,
    onOpenAutoFocus,
    onEscapeKeyDown,
    'aria-describedby': ariaDescribedby,
    ...props
  },
  ref,
): ReactElement | null {
  const t = useT();
  const overlay = useOverlayClose();
  const parentOverlayReady = useWaitForParentOverlay(overlay?.parentId);
  const [contentEl, attachContentRef] = useOverlayContentRef<HTMLDivElement>();
  const mergedRef = useMergedRef(ref, attachContentRef);
  const { host: portalHost, bridge: portalBridge } = useStablePortalHost(
    portalContainer,
    (overlay ? overlay.open : Boolean(contentEl)) && parentOverlayReady,
  );

  useRegisterOverlayEscape(
    (event) => {
      onEscapeKeyDown?.(event);
      if (!event.defaultPrevented) {
        overlay?.close();
      }
    },
    parentOverlayReady ? undefined : false,
    contentEl,
    portalContainer,
  );

  if (!parentOverlayReady) {
    return null;
  }

  const handleOpenAutoFocus = (event: Event): void => {
    if (
      hasDescendantOverlay(overlay?.overlayId) ||
      hasFocusedDescendantOverlay(overlay?.overlayId)
    ) {
      event.preventDefault();
      return;
    }
    onOpenAutoFocus?.(event);
  };

  const handleEscape = (event: KeyboardEvent): void => {
    stopOverlayKeyPropagation(event);
    if (delegateEscapeToDescendant(overlay?.overlayId, event)) {
      event.preventDefault();
      return;
    }
    onEscapeKeyDown?.(event);
  };

  const sharedClassName = cn(
    'fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-lg border border-border bg-card p-6 text-card-foreground shadow-dialog outline-none motion-reduce:transition-none',
    className,
  );

  const closeButton = showCloseButton ? (
    <DialogPrimitive.Close
      aria-label={t('common.close')}
      className="absolute top-4 right-4 inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
    >
      <X className="size-4" aria-hidden="true" />
    </DialogPrimitive.Close>
  ) : null;

  if (asChild) {
    return (
      <>
        {portalBridge}
        <DialogPortal container={portalHost}>
          <DialogOverlay />
          <DialogPrimitive.Content
            ref={mergedRef}
            asChild
            data-slot="dialog-content"
            aria-describedby={ariaDescribedby}
            onOpenAutoFocus={handleOpenAutoFocus}
            onEscapeKeyDown={handleEscape}
            className={sharedClassName}
            {...props}
          >
            {injectSlotChildren(
              children,
              undefined,
              <>
                <OverlayAriaSync />
                {closeButton}
              </>,
            )}
          </DialogPrimitive.Content>
        </DialogPortal>
      </>
    );
  }

  return (
    <>
      {portalBridge}
      <DialogPortal container={portalHost}>
        <DialogOverlay />
        <DialogPrimitive.Content
          ref={mergedRef}
          data-slot="dialog-content"
          aria-describedby={ariaDescribedby}
          onOpenAutoFocus={handleOpenAutoFocus}
          onEscapeKeyDown={handleEscape}
          className={sharedClassName}
          {...props}
        >
          <OverlayAriaSync />
          {children}
          {closeButton}
        </DialogPrimitive.Content>
      </DialogPortal>
    </>
  );
});

/** Props accepted by `DialogHeader` and `DialogFooter`. */
export type DialogSlotProps = HTMLAttributes<HTMLDivElement>;

/** Vertical title/description header container inside `DialogContent`. */
export function DialogHeader({ className, ...props }: DialogSlotProps): ReactElement {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-1.5 text-left', className)}
      {...props}
    />
  );
}

/** Action button bar at the bottom of `DialogContent`. */
export function DialogFooter({ className, ...props }: DialogSlotProps): ReactElement {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

/** Props accepted by `DialogTitle`. */
export type DialogTitleProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Title>;

/** Accessible modal heading linked via `aria-labelledby`. */
export const DialogTitle = forwardRef<ComponentRef<typeof DialogPrimitive.Title>, DialogTitleProps>(
  function DialogTitle({ className, ...props }, ref): ReactElement {
    return (
      <DialogPrimitive.Title
        ref={ref}
        data-slot="dialog-title"
        className={cn(
          'text-base leading-snug font-semibold tracking-tight text-foreground',
          className,
        )}
        {...props}
      />
    );
  },
);

/** Props accepted by `DialogDescription`. */
export type DialogDescriptionProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Description>;

/** Optional accessible modal description linked via `aria-describedby`. */
export const DialogDescription = forwardRef<
  ComponentRef<typeof DialogPrimitive.Description>,
  DialogDescriptionProps
>(function DialogDescription({ className, ...props }, ref): ReactElement {
  return (
    <DialogPrimitive.Description
      ref={ref}
      data-slot="dialog-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
});
