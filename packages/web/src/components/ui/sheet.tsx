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

/** Props accepted by `Sheet`. */
export type SheetProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Root>;

/** Root modal drawer controller built on `@radix-ui/react-dialog`. */
export function Sheet({
  open,
  defaultOpen,
  onOpenChange,
  modal = true,
  ...props
}: SheetProps): ReactElement {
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

/** Trigger element opening a `Sheet`. */
export const SheetTrigger = DialogPrimitive.Trigger;

/** Portal mount for `SheetContent` and `SheetOverlay`. */
export const SheetPortal = DialogPrimitive.Portal;

/** Button or element closing the enclosing `Sheet`. */
export const SheetClose = DialogPrimitive.Close;

/** Props accepted by `SheetOverlay`. */
export type SheetOverlayProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>;

/** Modal drawer backdrop rendered with `--color-scrim`. */
export const SheetOverlay = forwardRef<
  ComponentRef<typeof DialogPrimitive.Overlay>,
  SheetOverlayProps
>(function SheetOverlay({ className, ...props }, ref): ReactElement {
  return (
    <DialogPrimitive.Overlay
      ref={ref}
      data-slot="sheet-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-scrim transition-opacity motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
});

/** Anchor edge preset for `SheetContent` (`'responsive'` anchors bottom on phone, right on `>= md`). */
export type SheetSide = 'responsive' | 'right' | 'bottom' | 'left';

const SHEET_SIDE_CLASSES: Record<SheetSide, string> = {
  responsive:
    'inset-x-0 bottom-0 max-h-[90dvh] w-full rounded-t-lg border-t pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-0 md:left-auto md:h-full md:max-h-none md:w-full md:max-w-md md:rounded-none md:rounded-l-lg md:border-t-0 md:border-l md:pb-0',
  right: 'inset-y-0 right-0 h-full w-full max-w-md rounded-l-lg border-l',
  bottom:
    'inset-x-0 bottom-0 max-h-[90dvh] w-full rounded-t-lg border-t pb-[env(safe-area-inset-bottom)]',
  left: 'inset-y-0 left-0 h-full w-full max-w-md rounded-r-lg border-r',
};

/** Props accepted by `SheetContent`. */
export interface SheetContentProps extends ComponentPropsWithoutRef<
  typeof DialogPrimitive.Content
> {
  /** Edge placement (default: `'responsive'`, bottom on phone `< md`, right on desktop `>= md`). */
  side?: SheetSide;
  /** Optional portal mount target. */
  portalContainer?: HTMLElement | null;
  /** Shows the top-right close button (default: `true`). */
  showCloseButton?: boolean;
}

/**
 * Single-stop modal drawer anchored to the right on desktop (`>= md`) and the
 * bottom edge with safe-area padding on phone (`< md`).
 */
export const SheetContent = forwardRef<
  ComponentRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(function SheetContent(
  {
    side = 'responsive',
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
    'fixed z-50 flex max-h-[100dvh] flex-col gap-4 overflow-y-auto border-border bg-card p-6 text-card-foreground shadow-dialog transition-transform outline-none motion-reduce:transition-none',
    SHEET_SIDE_CLASSES[side],
    className,
  );

  const dragHandle =
    side === 'responsive' || side === 'bottom' ? (
      <div
        className={cn(
          'flex justify-center pt-0.5',
          side === 'responsive' ? 'md:hidden' : undefined,
        )}
        aria-hidden="true"
      >
        <span className="h-1 w-9 rounded-full bg-border" />
      </div>
    ) : null;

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
        <SheetPortal container={portalHost}>
          <SheetOverlay />
          <DialogPrimitive.Content
            ref={mergedRef}
            asChild
            data-slot="sheet-content"
            aria-describedby={ariaDescribedby}
            onOpenAutoFocus={handleOpenAutoFocus}
            onEscapeKeyDown={handleEscape}
            className={sharedClassName}
            {...props}
          >
            {injectSlotChildren(
              children,
              dragHandle,
              <>
                <OverlayAriaSync />
                {closeButton}
              </>,
            )}
          </DialogPrimitive.Content>
        </SheetPortal>
      </>
    );
  }

  return (
    <>
      {portalBridge}
      <SheetPortal container={portalHost}>
        <SheetOverlay />
        <DialogPrimitive.Content
          ref={mergedRef}
          data-slot="sheet-content"
          aria-describedby={ariaDescribedby}
          onOpenAutoFocus={handleOpenAutoFocus}
          onEscapeKeyDown={handleEscape}
          className={sharedClassName}
          {...props}
        >
          <OverlayAriaSync />
          {dragHandle}
          {children}
          {closeButton}
        </DialogPrimitive.Content>
      </SheetPortal>
    </>
  );
});

/** Props accepted by `SheetHeader` and `SheetFooter`. */
export type SheetSlotProps = HTMLAttributes<HTMLDivElement>;

/** Header layout container for `SheetTitle` and `SheetDescription`. */
export function SheetHeader({ className, ...props }: SheetSlotProps): ReactElement {
  return (
    <div
      data-slot="sheet-header"
      className={cn('flex flex-col gap-1.5 text-left', className)}
      {...props}
    />
  );
}

/** Footer layout container pinned to the bottom of `SheetContent`. */
export function SheetFooter({ className, ...props }: SheetSlotProps): ReactElement {
  return (
    <div
      data-slot="sheet-footer"
      className={cn('mt-auto flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

/** Props accepted by `SheetTitle`. */
export type SheetTitleProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Title>;

/** Accessible title heading inside `SheetContent`. */
export const SheetTitle = forwardRef<ComponentRef<typeof DialogPrimitive.Title>, SheetTitleProps>(
  function SheetTitle({ className, ...props }, ref): ReactElement {
    return (
      <DialogPrimitive.Title
        ref={ref}
        data-slot="sheet-title"
        className={cn(
          'text-base leading-snug font-semibold tracking-tight text-foreground',
          className,
        )}
        {...props}
      />
    );
  },
);

/** Props accepted by `SheetDescription`. */
export type SheetDescriptionProps = ComponentPropsWithoutRef<typeof DialogPrimitive.Description>;

/** Optional accessible description inside `SheetContent`. */
export const SheetDescription = forwardRef<
  ComponentRef<typeof DialogPrimitive.Description>,
  SheetDescriptionProps
>(function SheetDescription({ className, ...props }, ref): ReactElement {
  return (
    <DialogPrimitive.Description
      ref={ref}
      data-slot="sheet-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
});
