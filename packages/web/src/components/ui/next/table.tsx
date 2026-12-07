import type {
  HTMLAttributes,
  ReactElement,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';

/** Props accepted by `Table`. */
export type TableProps = TableHTMLAttributes<HTMLTableElement>;

/** Semantic HTML table wrapped in a horizontal scroll container. */
export function Table({ className, ...props }: TableProps): ReactElement {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table
        data-slot="table"
        className={cn('w-full caption-bottom border-collapse text-sm', className)}
        {...props}
      />
    </div>
  );
}

/** Props accepted by `TableHeader`, `TableBody`, and `TableFooter`. */
export type TableSectionProps = HTMLAttributes<HTMLTableSectionElement>;

/** Table header section with `--color-border` row dividers. */
export function TableHeader({ className, ...props }: TableSectionProps): ReactElement {
  return (
    <thead
      data-slot="table-header"
      className={cn('[&_tr]:border-b [&_tr]:border-border [&_tr]:hover:bg-transparent', className)}
      {...props}
    />
  );
}

/** Table body section omitting the trailing bottom border. */
export function TableBody({ className, ...props }: TableSectionProps): ReactElement {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

/** Table footer summary section. */
export function TableFooter({ className, ...props }: TableSectionProps): ReactElement {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn('border-t border-border bg-tint font-medium [&>tr]:last:border-b-0', className)}
      {...props}
    />
  );
}

/** Props accepted by `TableRow`. */
export type TableRowProps = HTMLAttributes<HTMLTableRowElement>;

/** Table row enforcing a uniform 54px minimum height, border hairline, and `--color-tint` hover. */
export function TableRow({ className, ...props }: TableRowProps): ReactElement {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'h-[54px] min-h-[54px] border-b border-border transition-colors hover:bg-tint data-[state=selected]:bg-tint-strong motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
}

/** Props accepted by `TableHead`. */
export type TableHeadProps = ThHTMLAttributes<HTMLTableCellElement>;

/** Table column header cell. */
export function TableHead({ className, ...props }: TableHeadProps): ReactElement {
  return (
    <th
      data-slot="table-head"
      scope="col"
      className={cn(
        'px-4 py-3 text-left align-middle text-xs font-medium tracking-wide text-muted-foreground [&:has([role=checkbox])]:pr-0',
        className,
      )}
      {...props}
    />
  );
}

/** Props accepted by `TableCell`. */
export type TableCellProps = TdHTMLAttributes<HTMLTableCellElement>;

/** Standard table data cell. */
export function TableCell({ className, ...props }: TableCellProps): ReactElement {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'px-4 py-3 align-middle text-sm text-foreground [&:has([role=checkbox])]:pr-0',
        className,
      )}
      {...props}
    />
  );
}

/** Props accepted by `TableCaption`. */
export type TableCaptionProps = HTMLAttributes<HTMLTableCaptionElement>;

/** Optional table caption rendered below the table. */
export function TableCaption({ className, ...props }: TableCaptionProps): ReactElement {
  return (
    <caption
      data-slot="table-caption"
      className={cn('mt-3 text-xs text-muted-foreground', className)}
      {...props}
    />
  );
}
