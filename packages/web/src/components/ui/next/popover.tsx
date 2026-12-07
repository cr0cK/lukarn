import * as PopoverPrimitive from '@radix-ui/react-popover';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';
import {
  delegateEscapeToDescendant,
  hasDescendantOverlay,
  hasFocusedDescendantOverlay,
  isHiddenBehindActiveModal,
  OverlayCloseProvider,
  stopOverlayKeyPropagation,
  useControllableOpen,
  useHiddenBehindActiveModal,
  useMergedRef,
  useOverlayClose,
  useOverlayContentRef,
  useRegisterOverlayEscape,
  useStablePortalHost,
} from './overlay-keys';

/** Props accepted by `Popover`. */
export type PopoverProps = ComponentPropsWithoutRef<typeof PopoverPrimitive.Root>;

/** Root anchored popover controller built on `@radix-ui/react-popover`. */
export function Popover({
  open,
  defaultOpen,
  onOpenChange,
  modal = false,
  ...props
}: PopoverProps): ReactElement {
  const { resolvedOpen, handleOpenChange, close } = useControllableOpen(
    open,
    defaultOpen,
    onOpenChange,
  );
  return (
    <OverlayCloseProvider value={{ open: resolvedOpen, close, isModal: modal, trapsFocus: modal }}>
      <PopoverPrimitive.Root
        open={resolvedOpen}
        onOpenChange={handleOpenChange}
        modal={modal}
        {...props}
      />
    </OverlayCloseProvider>
  );
}

/** Trigger element toggling a `Popover`. */
export const PopoverTrigger = PopoverPrimitive.Trigger;

/** Optional virtual anchor element for `PopoverContent`. */
export const PopoverAnchor = PopoverPrimitive.Anchor;

/** Portal mount for `PopoverContent`. */
export const PopoverPortal = PopoverPrimitive.Portal;

/** Props accepted by `PopoverContent`. */
export interface PopoverContentProps extends ComponentPropsWithoutRef<
  typeof PopoverPrimitive.Content
> {
  /** Optional portal mount target (e.g. Lightbox's `.theme-dark` container). */
  portalContainer?: HTMLElement | null;
}

/**
 * Anchored floating surface for pickers and contextual filters, rendered with
 * `--color-popover`, `--shadow-popover`, and Lightbox-safe key isolation.
 */
export const PopoverContent = forwardRef<
  ComponentRef<typeof PopoverPrimitive.Content>,
  PopoverContentProps
>(function PopoverContent(
  {
    className,
    align = 'center',
    sideOffset = 6,
    portalContainer,
    onOpenAutoFocus,
    onCloseAutoFocus,
    onEscapeKeyDown,
    onKeyDown,
    ...props
  },
  ref,
): ReactElement | null {
  const overlay = useOverlayClose();
  const hiddenBehindModal = useHiddenBehindActiveModal(
    !overlay?.isModal,
    overlay?.overlayId,
    overlay?.ancestorIds,
  );
  const [contentEl, attachContentRef] = useOverlayContentRef<HTMLDivElement>();
  const mergedRef = useMergedRef(ref, attachContentRef);
  const { host: portalHost, bridge: portalBridge } = useStablePortalHost(
    portalContainer,
    (overlay ? overlay.open : Boolean(contentEl)) && !hiddenBehindModal,
  );

  useRegisterOverlayEscape(
    (event) => {
      onEscapeKeyDown?.(event);
      if (!event.defaultPrevented) {
        overlay?.close();
      }
    },
    hiddenBehindModal ? false : undefined,
    contentEl,
    portalContainer,
  );

  if (hiddenBehindModal) {
    return null;
  }

  return (
    <>
      {portalBridge}
      <PopoverPortal container={portalHost}>
        <PopoverPrimitive.Content
          ref={mergedRef}
          align={align}
          sideOffset={sideOffset}
          data-slot="popover-content"
          onOpenAutoFocus={(event) => {
            if (
              hasDescendantOverlay(overlay?.overlayId) ||
              hasFocusedDescendantOverlay(overlay?.overlayId) ||
              (!overlay?.isModal &&
                isHiddenBehindActiveModal(overlay?.overlayId, overlay?.ancestorIds))
            ) {
              event.preventDefault();
              return;
            }
            onOpenAutoFocus?.(event);
          }}
          onCloseAutoFocus={(event) => {
            if (
              !overlay?.isModal &&
              isHiddenBehindActiveModal(overlay?.overlayId, overlay?.ancestorIds)
            ) {
              event.preventDefault();
              return;
            }
            onCloseAutoFocus?.(event);
          }}
          onEscapeKeyDown={(event) => {
            stopOverlayKeyPropagation(event);
            if (delegateEscapeToDescendant(overlay?.overlayId, event)) {
              event.preventDefault();
              return;
            }
            onEscapeKeyDown?.(event);
          }}
          onKeyDown={(event) => {
            stopOverlayKeyPropagation(event);
            onKeyDown?.(event);
          }}
          className={cn(
            'z-50 w-72 rounded-md border border-border bg-popover p-4 text-popover-foreground shadow-popover outline-none motion-reduce:transition-none',
            className,
          )}
          {...props}
        />
      </PopoverPortal>
    </>
  );
});
