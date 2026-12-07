import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  Children,
  type ComponentPropsWithoutRef,
  type ComponentRef,
  createContext,
  forwardRef,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/cn';

const SelectDisabledSyncContext = createContext<
  ((slotId: string, disabled: boolean) => void) | null
>(null);

function inspectSelectTriggerInChildren(
  nodes: ReactNode,
  inheritedDisabled = false,
): { found: boolean; disabled: boolean } {
  let found = false;
  let disabled = false;
  Children.forEach(nodes, (child) => {
    if (!isValidElement<{ disabled?: boolean; children?: ReactNode }>(child)) return;
    if (child.type === SelectTrigger) {
      found = true;
      if (inheritedDisabled || child.props.disabled) disabled = true;
      return;
    }
    if (child.type === Select) return;
    const isPassThrough =
      typeof child.type === 'string' ||
      child.type === Fragment ||
      (child.type as { displayName?: string }).displayName === 'FieldControl';
    if (!isPassThrough) return;
    if (child.props.children !== undefined) {
      const nested = inspectSelectTriggerInChildren(
        child.props.children,
        inheritedDisabled || Boolean(child.props.disabled),
      );
      if (nested.found) {
        found = true;
        if (nested.disabled) disabled = true;
      }
    }
  });
  return { found, disabled };
}

/** Props accepted by the UIS `Select` root, allowing `null` to reset controlled-empty pickers. */
export interface SelectProps extends Omit<
  ComponentPropsWithoutRef<typeof SelectPrimitive.Root>,
  'value'
> {
  /** Controlled selection; `null` resets back to placeholder while `undefined` stays uncontrolled. */
  value?: string | null;
}

/** Keyboard-navigable select root supporting `value={null}` resets for controlled-empty pickers. */
export function Select({ value, disabled, children, ...props }: SelectProps): ReactElement {
  const rootValue = value === null ? '' : value;
  const disabledTriggersRef = useRef<Set<string>>(new Set());
  const [hasDisabledTrigger, setHasDisabledTrigger] = useState(false);
  const syncTriggerDisabled = useCallback((slotId: string, nextDisabled: boolean) => {
    const set = disabledTriggersRef.current;
    const prevHas = set.size > 0;
    if (nextDisabled) set.add(slotId);
    else set.delete(slotId);
    const nextHas = set.size > 0;
    if (nextHas !== prevHas) setHasDisabledTrigger(nextHas);
  }, []);
  const inspectedTrigger = inspectSelectTriggerInChildren(children);
  const effectiveDisabled = Boolean(
    disabled || hasDisabledTrigger || (inspectedTrigger.found && inspectedTrigger.disabled),
  );
  const resolvedDisabled = inspectedTrigger.found
    ? Boolean(disabled || inspectedTrigger.disabled)
    : effectiveDisabled;

  return (
    <SelectDisabledSyncContext.Provider value={syncTriggerDisabled}>
      <SelectPrimitive.Root value={rootValue} disabled={resolvedDisabled} {...props}>
        {children}
      </SelectPrimitive.Root>
    </SelectDisabledSyncContext.Provider>
  );
}

/** Logical option group within a `Select` menu. */
export const SelectGroup = SelectPrimitive.Group;

/** Displays the selected item's label or placeholder inside `SelectTrigger`. */
export const SelectValue = SelectPrimitive.Value;

/** Props accepted by `SelectTrigger`. */
export type SelectTriggerProps = Omit<
  ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>,
  'asChild'
> & {
  asChild?: never;
};

/** Combobox trigger button for `Select` styled with input and `--color-ring` focus tokens. */
export const SelectTrigger = forwardRef<
  ComponentRef<typeof SelectPrimitive.Trigger>,
  SelectTriggerProps
>(function SelectTrigger(
  { className, children, disabled, asChild: _asChild, ...props },
  ref,
): ReactElement {
  const slotId = useId();
  const syncTriggerDisabled = useContext(SelectDisabledSyncContext);

  useLayoutEffect(() => {
    if (!syncTriggerDisabled) return;
    syncTriggerDisabled(slotId, Boolean(disabled));
    return () => syncTriggerDisabled(slotId, false);
  }, [syncTriggerDisabled, slotId, disabled]);

  return (
    <SelectPrimitive.Trigger
      ref={ref}
      data-slot="select-trigger"
      disabled={disabled}
      className={cn(
        'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input-border bg-input px-3 py-1 text-left text-base font-medium text-foreground transition-colors hover:bg-input-hover focus:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-muted-foreground aria-[invalid=true]:border-destructive aria-[invalid=true]:shadow-[0_0_0_2px_var(--color-destructive-soft)] md:text-sm [&>span]:truncate',
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
});

/** Upward scroll button rendered when a `SelectContent` listbox overflows vertically. */
export const SelectScrollUpButton = forwardRef<
  ComponentRef<typeof SelectPrimitive.ScrollUpButton>,
  Omit<ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollUpButton>, 'asChild'> & {
    asChild?: never;
  }
>(function SelectScrollUpButton({ className, asChild: _asChild, ...props }, ref): ReactElement {
  return (
    <SelectPrimitive.ScrollUpButton
      ref={ref}
      className={cn(
        'flex cursor-default items-center justify-center py-1 text-muted-foreground',
        className,
      )}
      {...props}
    >
      <ChevronUp className="size-4" aria-hidden="true" />
    </SelectPrimitive.ScrollUpButton>
  );
});

/** Downward scroll button rendered when a `SelectContent` listbox overflows vertically. */
export const SelectScrollDownButton = forwardRef<
  ComponentRef<typeof SelectPrimitive.ScrollDownButton>,
  Omit<ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollDownButton>, 'asChild'> & {
    asChild?: never;
  }
>(function SelectScrollDownButton({ className, asChild: _asChild, ...props }, ref): ReactElement {
  return (
    <SelectPrimitive.ScrollDownButton
      ref={ref}
      className={cn(
        'flex cursor-default items-center justify-center py-1 text-muted-foreground',
        className,
      )}
      {...props}
    >
      <ChevronDown className="size-4" aria-hidden="true" />
    </SelectPrimitive.ScrollDownButton>
  );
});

/** Props accepted by `SelectContent`. */
export interface SelectContentProps extends Omit<
  ComponentPropsWithoutRef<typeof SelectPrimitive.Content>,
  'asChild'
> {
  asChild?: never;
  /** Optional portal target element (e.g. a `.theme-dark` lightbox container). */
  portalContainer?: HTMLElement | null;
}

/** Portaled `Select` listbox surface styled with popover semantic tokens. */
export const SelectContent = forwardRef<
  ComponentRef<typeof SelectPrimitive.Content>,
  SelectContentProps
>(function SelectContent(
  { className, children, position = 'popper', portalContainer, asChild: _asChild, ...props },
  ref,
): ReactElement {
  return (
    <SelectPrimitive.Portal container={portalContainer ?? undefined}>
      <SelectPrimitive.Content
        ref={ref}
        data-slot="select-content"
        position={position}
        sideOffset={4}
        className={cn(
          'relative z-50 max-h-[var(--radix-select-content-available-height)] min-w-[8rem] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-popover',
          className,
        )}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport
          className={cn(
            'p-1',
            position === 'popper' && 'w-full min-w-[var(--radix-select-trigger-width)]',
          )}
        >
          {children}
        </SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
});

/** Non-interactive section label inside a `Select` group. */
export const SelectLabel = forwardRef<
  ComponentRef<typeof SelectPrimitive.Label>,
  ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(function SelectLabel({ className, ...props }, ref): ReactElement {
  return (
    <SelectPrimitive.Label
      ref={ref}
      className={cn('px-2 py-1.5 text-xs font-medium text-muted-foreground', className)}
      {...props}
    />
  );
});

/** Props accepted by `SelectItem`. */
export type SelectItemProps = Omit<
  ComponentPropsWithoutRef<typeof SelectPrimitive.Item>,
  'asChild'
> & {
  asChild?: never;
};

/** Selectable option row inside `SelectContent`. */
export const SelectItem = forwardRef<ComponentRef<typeof SelectPrimitive.Item>, SelectItemProps>(
  function SelectItem({ className, children, asChild: _asChild, ...props }, ref): ReactElement {
    return (
      <SelectPrimitive.Item
        ref={ref}
        data-slot="select-item"
        className={cn(
          'relative flex w-full cursor-pointer items-center rounded-md py-1.5 pr-8 pl-2 text-sm text-popover-foreground select-none focus:bg-tint focus:shadow-[inset_0_0_0_4px_var(--color-card)] focus:-outline-offset-3 focus:outline-ring [&:focus:not(:focus-visible)]:shadow-none focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-ring data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
          className,
        )}
        {...props}
      >
        <span className="absolute right-2 flex size-3.5 items-center justify-center">
          <SelectPrimitive.ItemIndicator>
            <Check className="size-4 text-popover-foreground" aria-hidden="true" />
          </SelectPrimitive.ItemIndicator>
        </span>
        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      </SelectPrimitive.Item>
    );
  },
);

/** Visual divider between `Select` option groups. */
export const SelectSeparator = forwardRef<
  ComponentRef<typeof SelectPrimitive.Separator>,
  ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(function SelectSeparator({ className, ...props }, ref): ReactElement {
  return (
    <SelectPrimitive.Separator
      ref={ref}
      className={cn('-mx-1 my-1 h-px bg-border', className)}
      {...props}
    />
  );
});
