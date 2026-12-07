import type { HTMLAttributes, ReactElement } from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by `Card` and its structural subcomponents. */
export type CardProps = HTMLAttributes<HTMLDivElement>;

/** Elevated surface container styled with `--color-card` and `--radius-lg`. */
export function Card({ className, ...props }: CardProps): ReactElement {
  return (
    <div
      data-slot="card"
      className={cn(
        'overflow-hidden rounded-lg border border-border bg-card text-card-foreground',
        className,
      )}
      {...props}
    />
  );
}

/** Header region of a `Card` laying out title, description, and an optional right-aligned `CardAction`. */
export function CardHeader({ className, ...props }: CardProps): ReactElement {
  return (
    <div
      data-slot="card-header"
      className={cn(
        'grid auto-rows-min grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1 px-5 pt-4 pb-3',
        className,
      )}
      {...props}
    />
  );
}

/** Primary heading slot inside `CardHeader`. */
export function CardTitle({ className, ...props }: CardProps): ReactElement {
  return (
    <div
      data-slot="card-title"
      className={cn('col-start-1 text-base leading-snug font-semibold tracking-tight', className)}
      {...props}
    />
  );
}

/** Secondary description slot inside `CardHeader`. */
export function CardDescription({ className, ...props }: CardProps): ReactElement {
  return (
    <div
      data-slot="card-description"
      className={cn('col-start-1 text-xs text-muted-foreground', className)}
      {...props}
    />
  );
}

/** Right-aligned action slot spanning title and description rows inside `CardHeader`. */
export function CardAction({ className, ...props }: CardProps): ReactElement {
  return (
    <div
      data-slot="card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  );
}

/** Main body container of a `Card`. */
export function CardContent({ className, ...props }: CardProps): ReactElement {
  return <div data-slot="card-content" className={cn('px-5 py-4', className)} {...props} />;
}

/** Footer bar of a `Card` with top border and subtle `--color-tint` wash. */
export function CardFooter({ className, ...props }: CardProps): ReactElement {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        'flex flex-wrap items-center justify-end gap-2 border-t border-border bg-tint px-5 py-3',
        className,
      )}
      {...props}
    />
  );
}
