import type { ReactElement, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by the Tier 3 `PageHeader` pattern. */
export interface PageHeaderProps {
  /** Primary section or page title (`<h2>`). */
  title: string;
  /** Optional supporting description rendered below the title. */
  description?: ReactNode;
  /** Optional right-aligned primary CTA or action slot. */
  action?: ReactNode;
  /** Optional mobile (`< md`) section-navigation trigger rendered beside the title. */
  mobileNavTrigger?: ReactNode;
  /** Additional classes applied to the outer `<header>`. */
  className?: string;
}

/**
 * Standardized section/page heading with optional subtitle, right-aligned CTA,
 * and mobile section-navigation trigger.
 */
export function PageHeader({
  title,
  description,
  action,
  mobileNavTrigger,
  className,
}: PageHeaderProps): ReactElement {
  return (
    <header
      data-slot="page-header"
      className={cn('mb-5 flex flex-wrap items-start justify-between gap-4', className)}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {mobileNavTrigger && <div className="shrink-0 md:hidden">{mobileNavTrigger}</div>}
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
