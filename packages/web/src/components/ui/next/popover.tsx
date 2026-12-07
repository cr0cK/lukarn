import * as PopoverPrimitive from '@radix-ui/react-popover';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';
import { stopOverlayKeyPropagation } from './overlay-keys';

/** Root anchored popover controller built on `@radix-ui/react-popover`. */
export const Popover = PopoverPrimitive.Root;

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
    onEscapeKeyDown,
    onKeyDown,
    ...props
  },
  ref,
): ReactElement {
  return (
    <PopoverPortal container={portalContainer ?? undefined}>
      <PopoverPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        data-slot="popover-content"
        onEscapeKeyDown={(event) => {
          stopOverlayKeyPropagation(event);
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
  );
});
