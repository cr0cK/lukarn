import * as LabelPrimitive from '@radix-ui/react-label';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the UIS `Label` component. */
export type LabelProps = ComponentPropsWithoutRef<typeof LabelPrimitive.Root>;

/** Accessible form label built on `@radix-ui/react-label`. */
export const Label = forwardRef<ComponentRef<typeof LabelPrimitive.Root>, LabelProps>(
  function Label({ className, ...props }, ref): ReactElement {
    return (
      <LabelPrimitive.Root
        ref={ref}
        data-slot="label"
        className={cn(
          'text-sm leading-none font-medium text-foreground select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-60',
          className,
        )}
        {...props}
      />
    );
  },
);
