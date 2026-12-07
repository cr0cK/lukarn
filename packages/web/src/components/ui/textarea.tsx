import { forwardRef, type ReactElement, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the UIS `Textarea` component. */
export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

/** Multiline text input matching `Input` surface, border, focus ring, >= 16px mobile sizing, and `aria-invalid` styling. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, ...props },
  ref,
): ReactElement {
  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(
        'flex min-h-[84px] w-full resize-y rounded-md border border-input-border bg-input px-3 py-2 text-base leading-relaxed text-foreground transition-colors placeholder:text-muted-foreground hover:bg-input-hover focus:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 read-only:text-muted-foreground aria-[invalid=true]:border-destructive aria-[invalid=true]:shadow-[0_0_0_2px_var(--color-destructive-soft)] md:text-sm',
        className,
      )}
      {...props}
    />
  );
});
