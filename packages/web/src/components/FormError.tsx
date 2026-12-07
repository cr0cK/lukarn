import type { ReactElement } from 'react';
import { cn } from '../lib/cn';

/** Form- or section-level error alert styled with UIS semantic destructive tokens. */
export function FormError({
  message,
  className,
}: {
  message: string | null;
  className?: string;
}): ReactElement | null {
  if (!message) return null;
  return (
    <p
      role="alert"
      className={cn(
        'rounded-lg border border-destructive bg-destructive-soft px-3.5 py-2.5 text-sm text-destructive-text',
        className,
      )}
    >
      {message}
    </p>
  );
}
