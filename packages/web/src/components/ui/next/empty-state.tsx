import type { ReactElement, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the Tier 3 `EmptyState` pattern. */
export interface EmptyStateProps {
  /** Optional icon displayed inside a centered badge above the title. */
  icon?: ReactNode;
  /** Concise empty-state heading. */
  title: string;
  /** Optional explanatory copy below the title. */
  description?: ReactNode;
  /** Optional primary CTA button or link. */
  action?: ReactNode;
  /** Additional classes applied to the outer container. */
  className?: string;
}

/** Centered empty-state layout with icon badge, heading, supporting copy, and optional CTA. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps): ReactElement {
  return (
    <div
      data-slot="empty-state"
      className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}
    >
      {icon && (
        <div
          aria-hidden="true"
          className="mb-3 flex size-11 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground [&_svg]:size-5"
        >
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
