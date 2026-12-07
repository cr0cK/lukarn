import * as SeparatorPrimitive from '@radix-ui/react-separator';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the UIS `Separator` component. */
export type SeparatorProps = ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>;

/** Horizontal or vertical hairline divider built on `@radix-ui/react-separator`. */
export const Separator = forwardRef<ComponentRef<typeof SeparatorPrimitive.Root>, SeparatorProps>(
  function Separator(
    { className, orientation = 'horizontal', decorative = true, ...props },
    ref,
  ): ReactElement {
    return (
      <SeparatorPrimitive.Root
        ref={ref}
        decorative={decorative}
        orientation={orientation}
        data-slot="separator"
        className={cn(
          'shrink-0 bg-border data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px',
          className,
        )}
        {...props}
      />
    );
  },
);
