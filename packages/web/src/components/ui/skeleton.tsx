import type { HTMLAttributes, ReactElement } from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the UIS `Skeleton` placeholder. */
export type SkeletonProps = HTMLAttributes<HTMLDivElement>;

/** Muted pulse placeholder that disables animation under `prefers-reduced-motion: reduce`. */
export function Skeleton({ className, ...props }: SkeletonProps): ReactElement {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-muted motion-reduce:animate-none', className)}
      {...props}
    />
  );
}
