import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type ComponentRef,
  createContext,
  type CSSProperties,
  type Dispatch,
  forwardRef,
  type ReactElement,
  type SetStateAction,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal, flushSync } from 'react-dom';
import { cn } from '@/lib/cn';
import {
  OverlayCloseProvider,
  useMergedRef,
  useOverlayClose,
  useOverlayContentRef,
  useRegisterOverlayEscape,
  useStablePortalHost,
} from './overlay-keys';

interface RegisteredOptionEntry {
  slotId: string;
  value: string;
  disabled: boolean;
}

interface SelectDisabledSyncContextValue {
  rootRequired: boolean;
  setTriggerDisabled: Dispatch<SetStateAction<boolean>>;
  setTriggerDoc: Dispatch<SetStateAction<Document | null>>;
  setTriggerFormEl: Dispatch<SetStateAction<HTMLFormElement | null>>;
  setTriggerHasFormControl: Dispatch<SetStateAction<boolean>>;
  setLegendPortalTarget: Dispatch<SetStateAction<HTMLElement | null>>;
  registerTriggerEl: (el: HTMLButtonElement | null) => void;
  registerOption: (slotId: string, value: string | undefined, disabled: boolean) => void;
}

const noopSetTriggerDisabled: Dispatch<SetStateAction<boolean>> = () => {};
const noopSetTriggerDoc: Dispatch<SetStateAction<Document | null>> = () => {};
const noopSetTriggerFormEl: Dispatch<SetStateAction<HTMLFormElement | null>> = () => {};
const noopSetTriggerHasFormControl: Dispatch<SetStateAction<boolean>> = () => {};
const noopSetLegendPortalTarget: Dispatch<SetStateAction<HTMLElement | null>> = () => {};
const noopRegisterTriggerEl = (): void => {};
const noopRegisterOption = (): void => {};

const SelectDisabledSyncContext = createContext<SelectDisabledSyncContextValue>({
  rootRequired: false,
  setTriggerDisabled: noopSetTriggerDisabled,
  setTriggerDoc: noopSetTriggerDoc,
  setTriggerFormEl: noopSetTriggerFormEl,
  setTriggerHasFormControl: noopSetTriggerHasFormControl,
  setLegendPortalTarget: noopSetLegendPortalTarget,
  registerTriggerEl: noopRegisterTriggerEl,
  registerOption: noopRegisterOption,
});

const VISUALLY_HIDDEN_SELECT_STYLE: CSSProperties = {
  position: 'absolute',
  border: 0,
  width: '1px',
  height: '1px',
  padding: 0,
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0px, 0px, 0px, 0px)',
  whiteSpace: 'nowrap',
  wordWrap: 'normal',
};

function getFirstLegendChild(fieldset: Element): Element | null {
  for (const child of fieldset.children) {
    if (child.localName === 'legend') return child;
  }
  return null;
}

function isDisabledByAncestorFieldset(el: Element): boolean {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.localName === 'fieldset' && p.hasAttribute('disabled')) {
      const firstLegend = getFirstLegendChild(p);
      if (!firstLegend || !firstLegend.contains(el)) {
        return true;
      }
    }
  }
  return false;
}

function isElementWithLocalName(node: EventTarget | Node | null, name: string): boolean {
  if (!node || typeof node !== 'object' || !('nodeType' in node)) return false;
  return (node as Node).nodeType === 1 && (node as Element).localName === name;
}

function getDisabledFieldsetExemptionLegend(el: Element): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.localName === 'fieldset' && p.hasAttribute('disabled')) {
      const firstLegend = getFirstLegendChild(p);
      // Use nodeType instead of cross-realm `instanceof HTMLElement` so iframe portals match too.
      if (firstLegend && firstLegend.nodeType === 1 && firstLegend.contains(el)) {
        return firstLegend as HTMLElement;
      }
    }
  }
  return null;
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
  name,
  form,
  required,
  autoComplete,
  children,
  ...props
}: SelectProps): ReactElement {
  const isValueControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() => defaultValue ?? '');
  const resolvedValue = isValueControlled ? (value === null ? '' : value) : uncontrolledValue;
  const rootDisabled = Boolean(disabled);
  const rootRequired = Boolean(required);
  const [triggerDisabled, setTriggerDisabled] = useState(false);
  const [triggerDoc, setTriggerDoc] = useState<Document | null>(null);
  const [triggerFormEl, setTriggerFormEl] = useState<HTMLFormElement | null>(null);
  const [triggerHasFormControl, setTriggerHasFormControl] = useState(true);
  const [legendPortalTarget, setLegendPortalTarget] = useState<HTMLElement | null>(null);
  const [nativeOptions, setNativeOptions] = useState<RegisteredOptionEntry[]>([]);
  const effectiveDisabled = rootDisabled || triggerDisabled;
  const isOpenControlled = open !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(() =>
    effectiveDisabled ? false : Boolean(defaultOpen),
  );
  const effectiveOpen = effectiveDisabled ? false : isOpenControlled ? open : uncontrolledOpen;
  const prevOpenRef = useRef(effectiveOpen);
  const ownSelectRef = useRef<HTMLSelectElement | null>(null);
  const radixBubbleMarkerRef = useRef<HTMLSpanElement | null>(null);
  const radixAfterMarkerRef = useRef<HTMLSpanElement | null>(null);
  const syncTriggerElRef = useRef<HTMLButtonElement | null>(null);
  const initialDefaultValueRef = useRef(defaultValue ?? '');
  const resolvedValueRef = useRef(resolvedValue);
  const isValueControlledRef = useRef(isValueControlled);
  const effectiveDisabledRef = useRef(effectiveDisabled);
  const onValueChangeRef = useRef(onValueChange);
  const isInternalSelectSyncRef = useRef(false);
  const skipNextEffectChangeRef = useRef(false);
  const pendingFormResetRef = useRef(false);
  const isMountedRef = useRef(false);
  const mountedSelectValueRef = useRef(resolvedValue);

  useLayoutEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    // Commit refs only after render commits so suspended renders never poison reset/event handlers.
    resolvedValueRef.current = resolvedValue;
    isValueControlledRef.current = isValueControlled;
    effectiveDisabledRef.current = effectiveDisabled;
    onValueChangeRef.current = onValueChange;
  }, [resolvedValue, isValueControlled, effectiveDisabled, onValueChange]);

  useLayoutEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = effectiveOpen;
    if (effectiveDisabled && wasOpen) {
      if (!isOpenControlled) setUncontrolledOpen(false);
      onOpenChange?.(false);
    }
  }, [effectiveDisabled, effectiveOpen, isOpenControlled, onOpenChange]);

  const hasEmptyOption = nativeOptions.some((o) => o.value === '');
  const isFormControl = Boolean(form) || triggerHasFormControl;

  useLayoutEffect(() => {
    const selectEl = ownSelectRef.current;
    if (!selectEl) return;
    // Sync defaultSelected for both uncontrolled defaults and controlled values so native form.reset()
    // produces the right FormData value synchronously before microtask reconciliation.
    const defaultTarget = isValueControlled ? resolvedValue : initialDefaultValueRef.current;
    for (let i = 0; i < selectEl.options.length; i++) {
      const opt = selectEl.options[i]!;
      opt.defaultSelected = opt.value === defaultTarget;
    }
    if (selectEl.value !== resolvedValue) {
      selectEl.value = resolvedValue;
    }
  }, [resolvedValue, isValueControlled, nativeOptions, legendPortalTarget, isFormControl, form]);

  useEffect(() => {
    const selectEl = ownSelectRef.current;
    if (!selectEl) return;
    if (mountedSelectValueRef.current === resolvedValue) return;
    mountedSelectValueRef.current = resolvedValue;
    if (skipNextEffectChangeRef.current) {
      skipNextEffectChangeRef.current = false;
      return;
    }
    isInternalSelectSyncRef.current = true;
    try {
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    } finally {
      isInternalSelectSyncRef.current = false;
    }
  }, [resolvedValue]);

  useLayoutEffect(() => {
    const doc = triggerDoc;
    const resolveAssociatedForm = (): HTMLFormElement | null => {
      if (ownSelectRef.current?.form) return ownSelectRef.current.form;
      if (form && doc) {
        const el = doc.getElementById(form);
        return isElementWithLocalName(el, 'form') ? (el as HTMLFormElement) : null;
      }
      return triggerFormEl;
    };

    const handleResetEvent = (event: Event) => {
      const associatedForm = resolveAssociatedForm();
      if (!associatedForm || event.target !== associatedForm) return;
      // Suppress Radix's synchronous form reset listener until propagation finishes so `defaultPrevented` works.
      pendingFormResetRef.current = true;
      // Wait for event propagation (e.g. React `onReset={e => e.preventDefault()}`) to finish.
      queueMicrotask(() => {
        pendingFormResetRef.current = false;
        if (!isMountedRef.current) return;
        if (event.defaultPrevented) {
          if (ownSelectRef.current && ownSelectRef.current.value !== resolvedValueRef.current) {
            ownSelectRef.current.value = resolvedValueRef.current;
          }
          return;
        }
        if (!isValueControlledRef.current) {
          const resetTarget = initialDefaultValueRef.current;
          if (resolvedValueRef.current !== resetTarget) {
            resolvedValueRef.current = resetTarget;
            setUncontrolledValue(resetTarget);
            if (!effectiveDisabledRef.current) {
              onValueChangeRef.current?.(resetTarget);
            }
          }
        } else if (ownSelectRef.current) {
          ownSelectRef.current.value = resolvedValueRef.current;
        }
      });
    };

    const handleUnnamedRadixChangeCapture = (event: Event) => {
      if (event.isTrusted) return;
      const target = event.target as Node | null;
      if (!isElementWithLocalName(target, 'select')) return;
      const sel = target as HTMLSelectElement;
      if (sel === ownSelectRef.current) return;
      // Only suppress Radix's own unnamed bubble proxy strictly bracketed between Root markers.
      const beforeEl = radixBubbleMarkerRef.current;
      const afterEl = radixAfterMarkerRef.current;
      const expectedRadixBubbleSelect =
        beforeEl &&
        afterEl &&
        beforeEl.nextElementSibling &&
        beforeEl.nextElementSibling !== afterEl &&
        beforeEl.nextElementSibling === afterEl.previousElementSibling
          ? beforeEl.nextElementSibling
          : null;
      if (!expectedRadixBubbleSelect || sel !== expectedRadixBubbleSelect) return;
      const associatedForm = resolveAssociatedForm();
      if (associatedForm && sel.form !== associatedForm) return;
      if (
        !sel.hasAttribute('name') &&
        sel.getAttribute('aria-hidden') === 'true' &&
        sel.getAttribute('tabindex') === '-1' &&
        sel.style.position === 'absolute' &&
        sel.style.width === '1px' &&
        sel.style.height === '1px' &&
        sel.style.overflow === 'hidden'
      ) {
        event.stopPropagation();
      }
    };

    if (doc) {
      doc.addEventListener('reset', handleResetEvent, true);
      doc.addEventListener('change', handleUnnamedRadixChangeCapture, true);
    }
    const directForm = resolveAssociatedForm();
    const attachDirect = Boolean(directForm && (!doc || !doc.contains(directForm)));
    if (attachDirect && directForm) {
      directForm.addEventListener('reset', handleResetEvent, true);
    }

    return () => {
      if (doc) {
        doc.removeEventListener('reset', handleResetEvent, true);
        doc.removeEventListener('change', handleUnnamedRadixChangeCapture, true);
      }
      if (attachDirect && directForm) {
        directForm.removeEventListener('reset', handleResetEvent, true);
      }
    };
  }, [form, triggerDoc, triggerFormEl]);

  const registerOption = useCallback(
    (slotId: string, optValue: string | undefined, optDisabled: boolean) => {
      setNativeOptions((prev) => {
        const idx = prev.findIndex((o) => o.slotId === slotId);
        if (optValue === undefined) {
          if (idx === -1) return prev;
          const next = prev.slice();
          next.splice(idx, 1);
          return next;
        }
        const existing = idx !== -1 ? prev[idx] : undefined;
        if (existing && existing.value === optValue && existing.disabled === optDisabled) {
          return prev;
        }
        const nextEntry: RegisteredOptionEntry = {
          slotId,
          value: optValue,
          disabled: optDisabled,
        };
        if (idx === -1) return [...prev, nextEntry];
        const next = prev.slice();
        next[idx] = nextEntry;
        return next;
      });
    },
    [],
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (effectiveDisabled && nextOpen) return;
      if (!isOpenControlled) setUncontrolledOpen(nextOpen);
      onOpenChange?.(nextOpen);
    },
    [effectiveDisabled, isOpenControlled, onOpenChange],
  );

  const handleRadixValueChange = useCallback(
    (nextValue: string) => {
      if (pendingFormResetRef.current) return;
      if (effectiveDisabled) return;
      if (!isValueControlled) setUncontrolledValue(nextValue);
      onValueChange?.(nextValue);
    },
    [effectiveDisabled, isValueControlled, onValueChange],
  );

  const handleNativeSelectChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      if (isInternalSelectSyncRef.current) return;
      const nextValue = event.currentTarget.value;
      if (effectiveDisabled) {
        event.currentTarget.value = resolvedValue;
        return;
      }
      if (isValueControlled) {
        event.currentTarget.value = resolvedValue;
        onValueChange?.(nextValue);
        return;
      }
      skipNextEffectChangeRef.current = true;
      setUncontrolledValue(nextValue);
      onValueChange?.(nextValue);
    },
    [effectiveDisabled, isValueControlled, onValueChange, resolvedValue],
  );

  const registerTriggerEl = useCallback((el: HTMLButtonElement | null) => {
    syncTriggerElRef.current = el;
  }, []);

  const handleNativeSelectFocus = useCallback(() => {
    if (!effectiveDisabledRef.current) {
      syncTriggerElRef.current?.focus();
    }
  }, []);

  const syncCtx = useMemo(
    () => ({
      rootRequired,
      setTriggerDisabled,
      setTriggerDoc,
      setTriggerFormEl,
      setTriggerHasFormControl,
      setLegendPortalTarget,
      registerTriggerEl,
      registerOption,
    }),
    [rootRequired, registerTriggerEl, registerOption],
  );

  const nativeSelectElement = isFormControl ? (
    <select
      ref={ownSelectRef}
      aria-hidden="true"
      required={required}
      tabIndex={-1}
      name={name}
      autoComplete={autoComplete}
      disabled={effectiveDisabled}
      form={form}
      value={resolvedValue}
      onChange={handleNativeSelectChange}
      onFocus={handleNativeSelectFocus}
      style={VISUALLY_HIDDEN_SELECT_STYLE}
    >
      {!hasEmptyOption && (resolvedValue === '' || initialDefaultValueRef.current === '') ? (
        <option value="" />
      ) : null}
      {nativeOptions.map((opt) => (
        <option key={opt.slotId} value={opt.value} disabled={opt.disabled} />
      ))}
    </select>
  ) : null;

  return (
    <SelectDisabledSyncContext.Provider value={syncCtx}>
      <OverlayCloseProvider
        value={{ open: effectiveOpen, close: () => handleOpenChange(false), isModal: true }}
      >
        <SelectPrimitive.Root
          value={resolvedValue}
          disabled={effectiveDisabled}
          open={effectiveOpen}
          onOpenChange={handleOpenChange}
          onValueChange={handleRadixValueChange}
          autoComplete={autoComplete}
          form={form}
          {...props}
        >
          {children}
          {isFormControl ? (
            <span
              ref={radixBubbleMarkerRef}
              hidden
              aria-hidden="true"
              style={{ display: 'none' }}
            />
          ) : null}
        </SelectPrimitive.Root>
      </OverlayCloseProvider>
      {isFormControl ? (
        <span ref={radixAfterMarkerRef} hidden aria-hidden="true" style={{ display: 'none' }} />
      ) : null}
      {nativeSelectElement && legendPortalTarget
        ? createPortal(nativeSelectElement, legendPortalTarget)
        : nativeSelectElement}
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
  const {
    rootRequired,
    setTriggerDisabled,
    setTriggerDoc,
    setTriggerFormEl,
    setTriggerHasFormControl,
    setLegendPortalTarget,
    registerTriggerEl,
  } = useContext(SelectDisabledSyncContext);
  const triggerElRef = useRef<HTMLButtonElement | null>(null);
  const lastDisabledRef = useRef<boolean | null>(null);
  const lastLegendTargetRef = useRef<HTMLElement | null>(null);
  const ownDisabledProp = Boolean(disabled);

  useLayoutEffect(() => {
    const computeState = (): { disabled: boolean; legendTarget: HTMLElement | null } => {
      if (ownDisabledProp) return { disabled: true, legendTarget: null };
      const button = triggerElRef.current;
      if (!button) return { disabled: false, legendTarget: null };
      if (isDisabledByAncestorFieldset(button)) {
        return { disabled: true, legendTarget: null };
      }
      return {
        disabled: false,
        legendTarget: getDisabledFieldsetExemptionLegend(button),
      };
    };

    const syncState = (next: { disabled: boolean; legendTarget: HTMLElement | null }) => {
      lastDisabledRef.current = next.disabled;
      lastLegendTargetRef.current = next.legendTarget;
      setTriggerDisabled((prev) => (prev === next.disabled ? prev : next.disabled));
      setLegendPortalTarget((prev) => (prev === next.legendTarget ? prev : next.legendTarget));
    };

    syncState(computeState());

    const button = triggerElRef.current;
    const doc = button?.ownerDocument ?? null;
    const triggerForm = button?.form ?? null;
    setTriggerDoc((prev) => (prev === doc ? prev : doc));
    setTriggerFormEl((prev) => (prev === triggerForm ? prev : triggerForm));
    setTriggerHasFormControl(Boolean(triggerForm));
    if (!button || !doc || typeof MutationObserver === 'undefined') {
      return undefined;
    }

    let trackedFieldsets: Element[] = [];
    const handleStructuralChange = () => {
      if (!triggerElRef.current?.isConnected && !ownDisabledProp) return;
      const next = computeState();
      if (
        next.disabled === lastDisabledRef.current &&
        next.legendTarget === lastLegendTargetRef.current
      ) {
        return;
      }
      flushSync(() => {
        syncState(next);
      });
    };

    const fieldsetObserver = new MutationObserver(handleStructuralChange);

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
      handleStructuralChange();
    });
    moveObserver.observe(moveRoot, { childList: true, subtree: true });

    return () => {
      moveObserver.disconnect();
      fieldsetObserver.disconnect();
    };
  });

  useLayoutEffect(() => {
    return () => {
      registerTriggerEl(null);
      setTriggerDisabled(false);
      setTriggerDoc(null);
      setTriggerFormEl(null);
      setTriggerHasFormControl(true);
      setLegendPortalTarget(null);
    };
  }, [
    registerTriggerEl,
    setTriggerDisabled,
    setTriggerDoc,
    setTriggerFormEl,
    setTriggerHasFormControl,
    setLegendPortalTarget,
  ]);

  const mergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      triggerElRef.current = node;
      registerTriggerEl(node);
      if (typeof ref === 'function') {
        const cleanup = (ref as (el: HTMLButtonElement | null) => void | (() => void))(node);
        if (typeof cleanup === 'function') {
          return () => {
            triggerElRef.current = null;
            registerTriggerEl(null);
            cleanup();
          };
        }
      } else if (ref) {
        ref.current = node;
      }
      return undefined;
    },
    [ref, registerTriggerEl],
  );

  return (
    <SelectPrimitive.Trigger
      ref={mergedRef}
      data-slot="select-trigger"
      aria-required={rootRequired || undefined}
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
  const overlay = useOverlayClose();
  const [contentEl, attachContentRef] = useOverlayContentRef<HTMLDivElement>();
  const mergedRef = useMergedRef(ref, attachContentRef);
  const { host: portalHost, bridge: portalBridge } = useStablePortalHost(
    portalContainer,
    overlay ? overlay.open : Boolean(contentEl),
  );

  useRegisterOverlayEscape(
    (event) => {
      props.onEscapeKeyDown?.(event);
      if (!event.defaultPrevented) {
        overlay?.close();
      }
    },
    undefined,
    contentEl,
    portalContainer,
  );

  return (
    <>
      {portalBridge}
      <SelectPrimitive.Portal container={portalHost}>
        <SelectPrimitive.Content
          ref={mergedRef}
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
    </>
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
    const slotId = useId();
    const { registerOption } = useContext(SelectDisabledSyncContext);
    const itemValue = props.value;
    const itemDisabled = Boolean(props.disabled);

    useLayoutEffect(() => {
      registerOption(slotId, itemValue, itemDisabled);
      return () => registerOption(slotId, undefined, false);
    }, [registerOption, slotId, itemValue, itemDisabled]);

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
