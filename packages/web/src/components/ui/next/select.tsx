import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  createContext,
  type Dispatch,
  forwardRef,
  type ReactElement,
  type SetStateAction,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { cn } from '@/lib/cn';

interface SelectDisabledSyncContextValue {
  setTriggerDisabled: Dispatch<SetStateAction<boolean>>;
  setTriggerDoc: Dispatch<SetStateAction<Document | null>>;
}

const noopSetTriggerDisabled: Dispatch<SetStateAction<boolean>> = () => {};
const noopSetTriggerDoc: Dispatch<SetStateAction<Document | null>> = () => {};

const SelectDisabledSyncContext = createContext<SelectDisabledSyncContextValue>({
  setTriggerDisabled: noopSetTriggerDisabled,
  setTriggerDoc: noopSetTriggerDoc,
});

function isDisabledByAncestorFieldset(el: Element): boolean {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.localName === 'fieldset' && p.hasAttribute('disabled')) {
      let firstLegend: Element | null = null;
      for (const child of p.children) {
        if (child.localName === 'legend') {
          firstLegend = child;
          break;
        }
      }
      if (!firstLegend || !firstLegend.contains(el)) {
        return true;
      }
    }
  }
  return false;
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
export function Select({
  value,
  defaultValue,
  disabled,
  open,
  defaultOpen,
  onOpenChange,
  onValueChange,
  children,
  ...props
}: SelectProps): ReactElement {
  const isValueControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() => defaultValue ?? '');
  const resolvedValue = isValueControlled ? (value === null ? '' : value) : uncontrolledValue;
  const rootDisabled = Boolean(disabled);
  const [triggerDisabled, setTriggerDisabled] = useState(false);
  const [triggerDoc, setTriggerDoc] = useState<Document | null>(null);
  const effectiveDisabled = rootDisabled || triggerDisabled;
  const isOpenControlled = open !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(() =>
    effectiveDisabled ? false : Boolean(defaultOpen),
  );
  const effectiveOpen = effectiveDisabled ? false : isOpenControlled ? open : uncontrolledOpen;
  const prevOpenRef = useRef(effectiveOpen);
  const changingSelectTargetRef = useRef<HTMLSelectElement | null>(null);

  useLayoutEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = effectiveOpen;
    if (effectiveDisabled && wasOpen) {
      if (!isOpenControlled) setUncontrolledOpen(false);
      onOpenChange?.(false);
    }
  }, [effectiveDisabled, effectiveOpen, isOpenControlled, onOpenChange]);

  useLayoutEffect(() => {
    if (!effectiveDisabled || !triggerDoc) return;
    const onCaptureChange = (event: Event) => {
      changingSelectTargetRef.current =
        event.target instanceof HTMLSelectElement ? event.target : null;
    };
    const clearCaptureTarget = () => {
      changingSelectTargetRef.current = null;
    };
    triggerDoc.addEventListener('change', onCaptureChange, true);
    triggerDoc.addEventListener('change', clearCaptureTarget, false);
    return () => {
      triggerDoc.removeEventListener('change', onCaptureChange, true);
      triggerDoc.removeEventListener('change', clearCaptureTarget, false);
      changingSelectTargetRef.current = null;
    };
  }, [effectiveDisabled, triggerDoc]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (effectiveDisabled && nextOpen) return;
      if (!isOpenControlled) setUncontrolledOpen(nextOpen);
      onOpenChange?.(nextOpen);
    },
    [effectiveDisabled, isOpenControlled, onOpenChange],
  );

  const handleValueChange = useCallback(
    (nextValue: string) => {
      if (effectiveDisabled) {
        // Guard uncontrolled selection state AND revert any direct change event dispatched on a disabled companion select.
        if (changingSelectTargetRef.current) {
          changingSelectTargetRef.current.value = resolvedValue;
          changingSelectTargetRef.current = null;
        }
        return;
      }
      if (!isValueControlled) setUncontrolledValue(nextValue);
      onValueChange?.(nextValue);
    },
    [effectiveDisabled, isValueControlled, onValueChange, resolvedValue],
  );

  const syncCtx = useMemo(() => ({ setTriggerDisabled, setTriggerDoc }), []);

  return (
    <SelectDisabledSyncContext.Provider value={syncCtx}>
      <SelectPrimitive.Root
        value={resolvedValue}
        disabled={effectiveDisabled}
        open={effectiveOpen}
        onOpenChange={handleOpenChange}
        onValueChange={handleValueChange}
        {...props}
      >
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
  const { setTriggerDisabled, setTriggerDoc } = useContext(SelectDisabledSyncContext);
  const triggerElRef = useRef<HTMLButtonElement | null>(null);
  const lastDisabledRef = useRef<boolean | null>(null);
  const ownDisabledProp = Boolean(disabled);

  useLayoutEffect(() => {
    const computeDisabled = (): boolean => {
      if (ownDisabledProp) return true;
      const button = triggerElRef.current;
      return button ? isDisabledByAncestorFieldset(button) : false;
    };

    const syncState = (next: boolean) => {
      lastDisabledRef.current = next;
      setTriggerDisabled((prev) => (prev === next ? prev : next));
    };

    syncState(computeDisabled());

    const button = triggerElRef.current;
    const doc = button?.ownerDocument ?? null;
    setTriggerDoc((prev) => (prev === doc ? prev : doc));
    if (!button || !doc || typeof MutationObserver === 'undefined') {
      return undefined;
    }

    let trackedFieldsets: Element[] = [];
    const fieldsetObserver = new MutationObserver(() => {
      if (!triggerElRef.current?.isConnected && !ownDisabledProp) return;
      const next = computeDisabled();
      if (next === lastDisabledRef.current) return;
      flushSync(() => {
        syncState(next);
      });
    });

    const rebindFieldsets = () => {
      fieldsetObserver.disconnect();
      trackedFieldsets = [];
      for (let p = button.parentElement; p; p = p.parentElement) {
        if (p.localName === 'fieldset') trackedFieldsets.push(p);
      }
      for (const fs of trackedFieldsets) {
        fieldsetObserver.observe(fs, {
          attributes: true,
          attributeFilter: ['disabled'],
          childList: true,
          subtree: true,
        });
      }
    };

    rebindFieldsets();

    const moveRoot = doc.documentElement ?? doc;
    const moveObserver = new MutationObserver((mutations) => {
      const moved = mutations.some((m) => {
        for (let i = 0; i < m.addedNodes.length; i++) {
          const added = m.addedNodes[i];
          if (
            added &&
            (added === button || (added.nodeType === 1 && (added as Element).contains(button)))
          ) {
            return true;
          }
        }
        return trackedFieldsets.some((fs) => m.target === fs || fs.contains(m.target));
      });
      if (!moved) return;
      rebindFieldsets();
      const next = computeDisabled();
      if (next === lastDisabledRef.current) return;
      flushSync(() => {
        syncState(next);
      });
    });
    moveObserver.observe(moveRoot, { childList: true, subtree: true });

    return () => {
      moveObserver.disconnect();
      fieldsetObserver.disconnect();
    };
  });

  useLayoutEffect(() => {
    return () => {
      setTriggerDisabled(false);
      setTriggerDoc(null);
    };
  }, [setTriggerDisabled, setTriggerDoc]);

  const mergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      triggerElRef.current = node;
      if (typeof ref === 'function') {
        const cleanup = (ref as (el: HTMLButtonElement | null) => void | (() => void))(node);
        if (typeof cleanup === 'function') {
          return () => {
            triggerElRef.current = null;
            cleanup();
          };
        }
      } else if (ref) {
        ref.current = node;
      }
      return undefined;
    },
    [ref],
  );

  return (
    <SelectPrimitive.Trigger
      ref={mergedRef}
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
