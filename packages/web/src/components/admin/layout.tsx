import type { ReactElement, ReactNode } from 'react';
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '../ui';

/**
 * Administration row: description on one side, actions on the other.
 *
 * Stacked below `xl`, in a row above it so titles and role badges stay readable
 * beside the `AdminNav` sidebar without truncation.
 */
export const ROW_CLASS = 'flex flex-col gap-3 xl:flex-row xl:gap-4';

/**
 * Row action group. In a row it aligns right; when stacked, it keeps button width
 * instead of stretching across the line.
 */
export const ROW_ACTIONS_CLASS = 'flex flex-wrap items-center gap-2 xl:justify-end';

/**
 * Shared UIS `Card` section shell for `/admin` and `/settings`, rendering an
 * accessible `<h2>` heading inside `CardTitle`, optional `description`, and
 * optional top-right `action`.
 */
export function AdminSectionCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <CardTitle>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
        </CardTitle>
        {description && <CardDescription className="text-sm">{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      {children}
    </Card>
  );
}

/** Exclusive radio choice card carrying a label and supporting explanation. */
export function Choice({
  name,
  id,
  checked,
  onSelect,
  label,
  hint,
  disabled = false,
}: {
  name: string;
  id: string;
  checked: boolean;
  onSelect: () => void;
  label: string;
  hint: ReactNode;
  disabled?: boolean;
}): ReactElement {
  return (
    <label
      htmlFor={id}
      className={`flex gap-2.5 rounded-md border px-3 py-2 transition-colors ${
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      } ${checked ? 'border-primary bg-primary-soft' : 'border-border hover:bg-tint'}`}
    >
      <input
        id={id}
        name={name}
        type="radio"
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 size-4 shrink-0 accent-primary"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">{label}</span>
        <span id={`${id}-hint`} className="block text-xs text-muted-foreground">
          {hint}
        </span>
      </span>
    </label>
  );
}
