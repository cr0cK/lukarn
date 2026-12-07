import type { ReactElement, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Card } from './card';
import { Skeleton } from './skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table';

/** Column descriptor for the desktop (`>= md`) table view of `DataTableShell`. */
export interface DataTableColumn<T> {
  /** Stable column key. */
  key: string;
  /** Column header label. */
  header: ReactNode;
  /** Horizontal alignment of the column header and cells. */
  align?: 'left' | 'right';
  /** Optional width or layout utility classes applied to `<th>` and `<td>`. */
  className?: string;
  /** Renders the desktop cell for a row item. */
  cell: (item: T) => ReactNode;
}

/** Props accepted by the Tier 3 `DataTableShell` responsive data-list pattern. */
export interface DataTableShellProps<T> {
  /** Items displayed in the desktop table and mobile stacked card list. */
  items: readonly T[];
  /** Extracts a unique React key for each item. */
  getKey: (item: T) => string;
  /** Desktop (`>= md`) column descriptors. */
  columns: readonly DataTableColumn<T>[];
  /** Mobile (`< md`) stacked card renderer. */
  renderMobileCard: (item: T) => ReactNode;
  /** Optional filter/search toolbar rendered above the data list. */
  toolbar?: ReactNode;
  /** Displays skeleton rows and cards while data is loading. */
  loading?: boolean;
  /** Number of skeleton placeholders rendered while `loading` is true (default: `4`). */
  loadingRows?: number;
  /** Empty-state content rendered when not loading and `items` is empty. */
  emptyState?: ReactNode;
  /** Additional classes applied to the outer `Card`. */
  className?: string;
}

/**
 * Responsive data-list shell switching via CSS between a semantic `Table` at
 * `>= md` and stacked rows below `md`, with loading skeletons and empty state.
 */
export function DataTableShell<T>({
  items,
  getKey,
  columns,
  renderMobileCard,
  toolbar,
  loading = false,
  loadingRows = 4,
  emptyState,
  className,
}: DataTableShellProps<T>): ReactElement {
  const skeletonIndices = Array.from({ length: Math.max(1, loadingRows) }, (_, index) => index);

  return (
    <Card data-slot="data-table-shell" className={className}>
      {toolbar && (
        <div
          data-slot="data-table-toolbar"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3"
        >
          {toolbar}
        </div>
      )}

      {loading ? (
        <>
          <div className="hidden md:block" data-slot="data-table-loading-desktop">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead
                      key={column.key}
                      className={cn(
                        column.align === 'right' ? 'text-right' : 'text-left',
                        column.className,
                      )}
                    >
                      {column.header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {skeletonIndices.map((rowIndex) => (
                  <TableRow key={rowIndex} aria-hidden="true">
                    {columns.map((column) => (
                      <TableCell
                        key={column.key}
                        className={cn(
                          column.align === 'right' ? 'text-right' : 'text-left',
                          column.className,
                        )}
                      >
                        <Skeleton
                          className={cn(
                            'h-4 w-full max-w-[10rem]',
                            column.align === 'right' && 'ml-auto max-w-[5rem]',
                          )}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div
            className="divide-y divide-border md:hidden"
            data-slot="data-table-loading-mobile"
            aria-hidden="true"
          >
            {skeletonIndices.map((rowIndex) => (
              <div key={rowIndex} className="space-y-2.5 p-4">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3.5 w-3/4" />
              </div>
            ))}
          </div>
        </>
      ) : items.length === 0 && emptyState ? (
        <div data-slot="data-table-empty">{emptyState}</div>
      ) : (
        <>
          <div className="hidden md:block" data-slot="data-table-desktop">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead
                      key={column.key}
                      className={cn(
                        column.align === 'right' ? 'text-right' : 'text-left',
                        column.className,
                      )}
                    >
                      {column.header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={getKey(item)}>
                    {columns.map((column) => (
                      <TableCell
                        key={column.key}
                        className={cn(
                          column.align === 'right' ? 'text-right' : 'text-left',
                          column.className,
                        )}
                      >
                        {column.cell(item)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="divide-y divide-border md:hidden" data-slot="data-table-mobile">
            {items.map((item) => (
              <div key={getKey(item)} className="flex flex-col gap-3 p-4">
                {renderMobileCard(item)}
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
