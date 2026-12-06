import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes, ReactElement } from 'react';
import { cn } from '@/lib/cn';

/** Semantic visual variants for the UIS `Badge` pill. */
export const badgeVariants = cva(
  'inline-flex h-[22px] items-center gap-1.5 rounded-full border border-transparent px-2.5 text-xs leading-none font-medium whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        outline: 'border-border bg-transparent text-muted-foreground',
        success: 'bg-success-soft text-success-text',
        warning: 'bg-warning-soft text-warning-text',
        destructive: 'bg-destructive-soft text-destructive-text',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

/** Props accepted by the UIS `Badge` component. */
export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

/** Non-wrapping status or category pill styled exclusively with semantic theme tokens. */
export function Badge({ className, variant, ...props }: BadgeProps): ReactElement {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
