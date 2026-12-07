import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check, Minus } from 'lucide-react';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the UIS `Checkbox` component. */
export type CheckboxProps = Omit<
  ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>,
  'asChild' | 'children'
> & {
  asChild?: never;
};

/** Accessible checkbox primitive built on `@radix-ui/react-checkbox` with semantic brand tokens. */
export const Checkbox = forwardRef<ComponentRef<typeof CheckboxPrimitive.Root>, CheckboxProps>(
  function Checkbox({ className, asChild: _asChild, ...props }, ref): ReactElement {
    return (
      <CheckboxPrimitive.Root
        ref={ref}
        data-slot="checkbox"
        className={cn(
          'peer inline-flex size-[18px] shrink-0 items-center justify-center rounded-sm border border-muted-foreground bg-input text-primary-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary [&[data-state=checked]_[data-icon=check]]:block [&[data-state=indeterminate]_[data-icon=minus]]:block',
          className,
        )}
        {...props}
      >
        <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
          <Check data-icon="check" className="hidden size-3.5 stroke-[2.5]" aria-hidden="true" />
          <Minus data-icon="minus" className="hidden size-3.5 stroke-[2.5]" aria-hidden="true" />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
    );
  },
);
