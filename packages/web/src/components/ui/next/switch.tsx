import * as SwitchPrimitive from '@radix-ui/react-switch';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the UIS `Switch` component. */
export type SwitchProps = Omit<
  ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>,
  'asChild' | 'children'
> & {
  asChild?: never;
};

/** Accessible toggle switch primitive built on `@radix-ui/react-switch` using `--color-primary` when checked. */
export const Switch = forwardRef<ComponentRef<typeof SwitchPrimitive.Root>, SwitchProps>(
  function Switch({ className, asChild: _asChild, ...props }, ref): ReactElement {
    return (
      <SwitchPrimitive.Root
        ref={ref}
        data-slot="switch"
        className={cn(
          'peer inline-flex h-[22px] w-[38px] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent bg-input-border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary',
          className,
        )}
        {...props}
      >
        <SwitchPrimitive.Thumb className="pointer-events-none block size-[18px] rounded-full bg-foreground shadow-xs transition-transform data-[state=checked]:translate-x-4 data-[state=checked]:bg-primary-foreground data-[state=unchecked]:translate-x-0" />
      </SwitchPrimitive.Root>
    );
  },
);
