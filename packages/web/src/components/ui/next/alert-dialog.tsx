import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type HTMLAttributes,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';
import { buttonVariants } from './button';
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

/** Props accepted by `AlertDialog`. */
export type AlertDialogProps = ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Root>;

/** Root confirmation dialog controller built on `@radix-ui/react-alert-dialog`. */
export function AlertDialog({
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: AlertDialogProps): ReactElement {
  const { resolvedOpen, handleOpenChange, close } = useControllableOpen(
    open,
    defaultOpen,
    onOpenChange,
  );
  return (
    <OverlayCloseProvider value={{ open: resolvedOpen, close, isModal: true, trapsFocus: true }}>
      <AlertDialogPrimitive.Root open={resolvedOpen} onOpenChange={handleOpenChange} {...props} />
    </OverlayCloseProvider>
  );
}

/** Trigger element opening an `AlertDialog`. */
export const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

/** Portal mount for `AlertDialogContent` and `AlertDialogOverlay`. */
export const AlertDialogPortal = AlertDialogPrimitive.Portal;

/** Props accepted by `AlertDialogOverlay`. */
export type AlertDialogOverlayProps = ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Overlay>;

/** Non-dismissible backdrop rendered with `--color-scrim`. */
export const AlertDialogOverlay = forwardRef<
  ComponentRef<typeof AlertDialogPrimitive.Overlay>,
  AlertDialogOverlayProps
>(function AlertDialogOverlay({ className, ...props }, ref): ReactElement {
  return (
    <AlertDialogPrimitive.Overlay
      ref={ref}
      data-slot="alert-dialog-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-scrim transition-opacity motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
});

/** Props accepted by `AlertDialogContent`. */
export interface AlertDialogContentProps extends ComponentPropsWithoutRef<
  typeof AlertDialogPrimitive.Content
> {
  /** Optional portal mount target. */
  portalContainer?: HTMLElement | null;
}

/** Accessible alert-dialog surface rendered with `--color-card` and `--shadow-dialog`. */
export const AlertDialogContent = forwardRef<
  ComponentRef<typeof AlertDialogPrimitive.Content>,
  AlertDialogContentProps
>(function AlertDialogContent(
  {
    className,
    children,
    asChild = false,
    portalContainer,
    onOpenAutoFocus,
    onEscapeKeyDown,
    'aria-describedby': ariaDescribedby,
    ...props
  },
  ref,
): ReactElement | null {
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

  return (
    <>
      {portalBridge}
      <AlertDialogPortal container={portalHost}>
        <AlertDialogOverlay />
        <AlertDialogPrimitive.Content
          ref={mergedRef}
          asChild={asChild}
          data-slot="alert-dialog-content"
          aria-describedby={ariaDescribedby}
          onOpenAutoFocus={(event) => {
            if (
              hasDescendantOverlay(overlay?.overlayId) ||
              hasFocusedDescendantOverlay(overlay?.overlayId)
            ) {
              event.preventDefault();
              return;
            }
            onOpenAutoFocus?.(event);
          }}
          onEscapeKeyDown={(event) => {
            stopOverlayKeyPropagation(event);
            if (delegateEscapeToDescendant(overlay?.overlayId, event)) {
              event.preventDefault();
              return;
            }
            onEscapeKeyDown?.(event);
          }}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-lg border border-border bg-card p-6 text-card-foreground shadow-dialog outline-none motion-reduce:transition-none',
            className,
          )}
          {...props}
        >
          {asChild ? (
            injectSlotChildren(children, <OverlayAriaSync />)
          ) : (
            <>
              <OverlayAriaSync />
              {children}
            </>
          )}
        </AlertDialogPrimitive.Content>
      </AlertDialogPortal>
    </>
  );
});

/** Props accepted by `AlertDialogHeader` and `AlertDialogFooter`. */
export type AlertDialogSlotProps = HTMLAttributes<HTMLDivElement>;

/** Header layout container for `AlertDialogTitle` and `AlertDialogDescription`. */
export function AlertDialogHeader({ className, ...props }: AlertDialogSlotProps): ReactElement {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn('flex flex-col gap-1.5 text-left', className)}
      {...props}
    />
  );
}

/** Footer action row for `AlertDialogCancel` and `AlertDialogAction`. */
export function AlertDialogFooter({ className, ...props }: AlertDialogSlotProps): ReactElement {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

/** Props accepted by `AlertDialogTitle`. */
export type AlertDialogTitleProps = ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Title>;

/** Accessible title heading inside `AlertDialogContent`. */
export const AlertDialogTitle = forwardRef<
  ComponentRef<typeof AlertDialogPrimitive.Title>,
  AlertDialogTitleProps
>(function AlertDialogTitle({ className, ...props }, ref): ReactElement {
  return (
    <AlertDialogPrimitive.Title
      ref={ref}
      data-slot="alert-dialog-title"
      className={cn(
        'text-base leading-snug font-semibold tracking-tight text-foreground',
        className,
      )}
      {...props}
    />
  );
});

/** Props accepted by `AlertDialogDescription`. */
export type AlertDialogDescriptionProps = ComponentPropsWithoutRef<
  typeof AlertDialogPrimitive.Description
>;

/** Accessible description block inside `AlertDialogContent`. */
export const AlertDialogDescription = forwardRef<
  ComponentRef<typeof AlertDialogPrimitive.Description>,
  AlertDialogDescriptionProps
>(function AlertDialogDescription({ className, ...props }, ref): ReactElement {
  return (
    <AlertDialogPrimitive.Description
      ref={ref}
      data-slot="alert-dialog-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
});

/** Props accepted by `AlertDialogAction`. */
export interface AlertDialogActionProps extends ComponentPropsWithoutRef<
  typeof AlertDialogPrimitive.Action
> {
  /** Button style preset (default: `'primary'`). */
  variant?: 'primary' | 'destructive' | 'secondary' | 'outline' | 'ghost' | 'link';
}

/** Confirmation button styled via `buttonVariants`. */
export const AlertDialogAction = forwardRef<
  ComponentRef<typeof AlertDialogPrimitive.Action>,
  AlertDialogActionProps
>(function AlertDialogAction({ className, variant = 'primary', ...props }, ref): ReactElement {
  return (
    <AlertDialogPrimitive.Action
      ref={ref}
      data-slot="alert-dialog-action"
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  );
});

/** Props accepted by `AlertDialogCancel`. */
export type AlertDialogCancelProps = ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Cancel>;

/** Cancellation button styled with the `outline` button preset. */
export const AlertDialogCancel = forwardRef<
  ComponentRef<typeof AlertDialogPrimitive.Cancel>,
  AlertDialogCancelProps
>(function AlertDialogCancel({ className, ...props }, ref): ReactElement {
  return (
    <AlertDialogPrimitive.Cancel
      ref={ref}
      data-slot="alert-dialog-cancel"
      className={cn(buttonVariants({ variant: 'outline' }), className)}
      {...props}
    />
  );
});
