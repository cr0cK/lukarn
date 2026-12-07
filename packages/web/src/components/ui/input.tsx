import { forwardRef, type InputHTMLAttributes, type ReactElement } from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the UIS `Input` component. */
export type InputProps = InputHTMLAttributes<HTMLInputElement>;

/** Single-line text input with >= 16px mobile sizing, semantic focus ring, and `aria-invalid` styling. */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, type = 'text', ...props },
  ref,
): ReactElement {
  return (
    <input
      ref={ref}
      type={type}
      data-slot="input"
      className={cn(
        'flex h-9 w-full rounded-md border border-input-border bg-input px-3 py-1 text-base font-medium text-foreground transition-colors placeholder:text-muted-foreground hover:bg-input-hover focus:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 read-only:text-muted-foreground aria-[invalid=true]:border-destructive aria-[invalid=true]:shadow-[0_0_0_2px_var(--color-destructive-soft)] md:text-sm',
        className,
      )}
      {...props}
    />
  );
});
