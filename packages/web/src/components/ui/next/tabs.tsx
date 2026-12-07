import * as TabsPrimitive from '@radix-ui/react-tabs';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';

/** Root tabbed interface controller built on `@radix-ui/react-tabs`. */
export const Tabs = TabsPrimitive.Root;

/** Props accepted by `TabsList`. */
export type TabsListProps = ComponentPropsWithoutRef<typeof TabsPrimitive.List>;

/** Horizontal tab strip supporting keyboard arrow navigation. */
export const TabsList = forwardRef<ComponentRef<typeof TabsPrimitive.List>, TabsListProps>(
  function TabsList({ className, ...props }, ref): ReactElement {
    return (
      <TabsPrimitive.List
        ref={ref}
        data-slot="tabs-list"
        className={cn(
          'inline-flex h-10 items-center justify-center rounded-md border border-border bg-muted p-1 text-muted-foreground',
          className,
        )}
        {...props}
      />
    );
  },
);

/** Props accepted by `TabsTrigger`. */
export type TabsTriggerProps = ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>;

/** Selectable tab button inside `TabsList`. */
export const TabsTrigger = forwardRef<ComponentRef<typeof TabsPrimitive.Trigger>, TabsTriggerProps>(
  function TabsTrigger({ className, ...props }, ref): ReactElement {
    return (
      <TabsPrimitive.Trigger
        ref={ref}
        data-slot="tabs-trigger"
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs motion-reduce:transition-none',
          className,
        )}
        {...props}
      />
    );
  },
);

/** Props accepted by `TabsContent`. */
export type TabsContentProps = ComponentPropsWithoutRef<typeof TabsPrimitive.Content>;

/** Tab panel body associated with a `TabsTrigger`. */
export const TabsContent = forwardRef<ComponentRef<typeof TabsPrimitive.Content>, TabsContentProps>(
  function TabsContent({ className, ...props }, ref): ReactElement {
    return (
      <TabsPrimitive.Content
        ref={ref}
        data-slot="tabs-content"
        className={cn(
          'mt-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          className,
        )}
        {...props}
      />
    );
  },
);
