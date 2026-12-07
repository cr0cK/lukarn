import { ChevronRight } from 'lucide-react';
import { type ReactElement, type ReactNode, useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import { PHONE_QUERY, useMediaQuery } from '@/lib/useMediaQuery';

/** Props accepted by the Tier 3 `SettingRow` pattern. */
export interface SettingRowProps {
  /** Human-readable setting label. */
  title: string;
  /** Optional supporting explanation shown beside the label or inside the expanded panel. */
  description?: ReactNode;
  /** Control(s) rendered inline (horizontal mode) or inside the disclosure body. */
  children: ReactNode;
  /**
   * Current summary value. When provided, switches the row into disclosure mode
   * below `md` (or on all viewports when `phoneOnly` is `false`).
   */
  value?: string;
  /** Limits disclosure collapsing to phones (`< md`). Defaults to `true`. */
  phoneOnly?: boolean;
  /** Auto-opens and locks the disclosure row open while validation is invalid. */
  invalid?: boolean;
  /** Opens on mount when the enclosed control requests initial focus. */
  autoFocus?: boolean;
  /** Opens the disclosure row on mount. */
  defaultOpen?: boolean;
  /** Additional classes applied to the outer container (when rendered as a row). */
  className?: string;
}

/**
 * Dual-mode setting row:
 * - Horizontal row (`value` omitted): always-visible label/description left, control right.
 * - Disclosure row (`value` supplied): collapsible `<button aria-expanded>` on phone
 *   (or all viewports when `phoneOnly={false}`) with `invalid` auto-open & lock, and
 *   direct passthrough at `>= md` when `phoneOnly` is true.
 */
export function SettingRow({
  title,
  description,
  children,
  value,
  phoneOnly = true,
  invalid = false,
  autoFocus = false,
  defaultOpen = false,
  className,
}: SettingRowProps): ReactElement {
  const t = useT();
  const phone = useMediaQuery(PHONE_QUERY);
  const [open, setOpen] = useState(() =>
    Boolean(defaultOpen || autoFocus || invalid || value === ''),
  );

  useEffect(() => {
    if (invalid) {
      setOpen(true);
    }
  }, [invalid]);

  // Horizontal mode when no summary `value` is provided.
  if (value === undefined) {
    return (
      <div
        data-slot="setting-row"
        className={cn(
          'flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between md:gap-6',
          className,
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-foreground">{title}</div>
          {description && <div className="mt-0.5 text-sm text-muted-foreground">{description}</div>}
        </div>
        <div className="shrink-0">{children}</div>
      </div>
    );
  }

  // Desktop passthrough when `phoneOnly` is true so callers' `sm:grid-cols-2` grids stay intact.
  if (phoneOnly && !phone) {
    return <>{children}</>;
  }

  const shown = open || invalid;

  return (
    <div
      data-slot="setting-row"
      className={cn('border-b border-border last:border-b-0', className)}
    >
      <button
        type="button"
        onClick={() => {
          if (!invalid) {
            setOpen((current) => !current);
          }
        }}
        aria-expanded={shown}
        aria-disabled={invalid || undefined}
        className={cn(
          'flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none',
          invalid ? 'cursor-default' : 'hover:bg-tint',
        )}
      >
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">
          {title}
        </span>
        {!shown && (
          <span className="max-w-[50%] shrink-0 truncate text-right text-sm text-foreground">
            {value || t('admin.notSet')}
          </span>
        )}
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
            shown && 'rotate-90',
          )}
        />
      </button>

      {shown && (
        <div className="px-4 pb-3">
          {description && <p className="mb-2 text-xs text-muted-foreground">{description}</p>}
          {children}
        </div>
      )}
    </div>
  );
}
