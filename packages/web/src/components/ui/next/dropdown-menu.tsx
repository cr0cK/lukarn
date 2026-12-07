import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { Check, ChevronRight, Circle } from 'lucide-react';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  forwardRef,
  type HTMLAttributes,
  type ReactElement,
} from 'react';
import { cn } from '@/lib/cn';
import {
  delegateEscapeToDescendant,
  injectSlotChildren,
  isHiddenBehindActiveModal,
  OverlayCloseProvider,
  stopOverlayKeyPropagation,
  useControllableOpen,
  useHiddenBehindActiveModal,
  useMergedRef,
  useOverlayClose,
  useOverlayContentRef,
  useRegisterOverlayEscape,
  useStablePortalHost,
} from './overlay-keys';

/** Props accepted by `DropdownMenu`. */
export type DropdownMenuProps = ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Root>;

/** Root menu controller built on `@radix-ui/react-dropdown-menu`. */
export function DropdownMenu({
  open,
  defaultOpen,
  onOpenChange,
  modal = true,
  ...props
}: DropdownMenuProps): ReactElement {
  const { resolvedOpen, handleOpenChange, close } = useControllableOpen(
    open,
    defaultOpen,
    onOpenChange,
  );
  return (
    <OverlayCloseProvider value={{ open: resolvedOpen, close, isModal: modal }}>
      <DropdownMenuPrimitive.Root
        open={resolvedOpen}
        onOpenChange={handleOpenChange}
        modal={modal}
        {...props}
      />
    </OverlayCloseProvider>
  );
}

/** Trigger button opening a `DropdownMenu`. */
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

/** Logical group container inside `DropdownMenuContent`. */
export const DropdownMenuGroup = DropdownMenuPrimitive.Group;

/** Portal mount for `DropdownMenuContent` and `DropdownMenuSubContent`. */
export const DropdownMenuPortal = DropdownMenuPrimitive.Portal;

/** Props accepted by `DropdownMenuSub`. */
export type DropdownMenuSubProps = ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Sub>;

/** Nested submenu controller built on `@radix-ui/react-dropdown-menu`. */
export function DropdownMenuSub({
  open,
  defaultOpen,
  onOpenChange,
  ...props
}: DropdownMenuSubProps): ReactElement {
  const parentOverlay = useOverlayClose();
  const { resolvedOpen, handleOpenChange, close } = useControllableOpen(
    open,
    defaultOpen,
    onOpenChange,
  );
  return (
    <OverlayCloseProvider
      value={{
        open: resolvedOpen,
        // Match Radix MenuSubContent Escape behavior: uncanceled Escape closes the root menu.
        close: () => {
          if (parentOverlay) {
            parentOverlay.close();
          } else {
            close();
          }
        },
      }}
    >
      <DropdownMenuPrimitive.Sub open={resolvedOpen} onOpenChange={handleOpenChange} {...props} />
    </OverlayCloseProvider>
  );
}

/** Exclusive radio item group inside `DropdownMenuContent`. */
export const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

/** Props accepted by `DropdownMenuSubTrigger`. */
export interface DropdownMenuSubTriggerProps extends ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.SubTrigger
> {
  /** Indents the item to align with check/radio indicator gutters. */
  inset?: boolean;
}

/** Item opening a nested `DropdownMenuSubContent`. */
export const DropdownMenuSubTrigger = forwardRef<
  ComponentRef<typeof DropdownMenuPrimitive.SubTrigger>,
  DropdownMenuSubTriggerProps
>(function DropdownMenuSubTrigger(
  { className, inset, asChild = false, children, ...props },
  ref,
): ReactElement {
  const chevron = (
    <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
  );
  return (
    <DropdownMenuPrimitive.SubTrigger
      ref={ref}
      asChild={asChild}
      data-slot="dropdown-menu-sub-trigger"
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-popover-foreground outline-none select-none focus:bg-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[state=open]:bg-tint',
        inset && 'pl-8',
        className,
      )}
      {...props}
    >
      {asChild ? (
        injectSlotChildren(children, undefined, chevron)
      ) : (
        <>
          {children}
          {chevron}
        </>
      )}
    </DropdownMenuPrimitive.SubTrigger>
  );
});

/** Props accepted by `DropdownMenuSubContent`. */
export interface DropdownMenuSubContentProps extends ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.SubContent
> {
  /** Optional portal mount target. */
  portalContainer?: HTMLElement | null;
}

/** Nested floating menu surface rendered with `--color-popover` and `--shadow-popover`. */
export const DropdownMenuSubContent = forwardRef<
  ComponentRef<typeof DropdownMenuPrimitive.SubContent>,
  DropdownMenuSubContentProps
>(function DropdownMenuSubContent(
  { className, portalContainer, onEscapeKeyDown, onKeyDown, ...props },
  ref,
): ReactElement {
  const overlay = useOverlayClose();
  const [contentEl, attachContentRef] = useOverlayContentRef<HTMLDivElement>();
  const mergedRef = useMergedRef(ref, attachContentRef);
  const { host: portalHost, bridge: portalBridge } = useStablePortalHost(
    portalContainer,
    Boolean(contentEl),
  );

  useRegisterOverlayEscape(
    (event) => {
      onEscapeKeyDown?.(event);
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
      <DropdownMenuPortal container={portalHost}>
        <DropdownMenuPrimitive.SubContent
          ref={mergedRef}
          data-slot="dropdown-menu-sub-content"
          onEscapeKeyDown={(event) => {
            stopOverlayKeyPropagation(event);
            if (delegateEscapeToDescendant(overlay?.overlayId, event)) {
              event.preventDefault();
              return;
            }
            onEscapeKeyDown?.(event);
          }}
          onKeyDown={(event) => {
            stopOverlayKeyPropagation(event);
            onKeyDown?.(event);
          }}
          className={cn(
            'z-50 min-w-[8rem] overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-popover outline-none motion-reduce:transition-none',
            className,
          )}
          {...props}
        />
      </DropdownMenuPortal>
    </>
  );
});

/** Props accepted by `DropdownMenuContent`. */
export interface DropdownMenuContentProps extends ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.Content
> {
  /** Optional portal mount target (e.g. Lightbox's `.theme-dark` container). */
  portalContainer?: HTMLElement | null;
}

/**
 * Floating menu surface with keyboard navigation (`role="menu"` / `menuitem`) and
 * Lightbox-safe key propagation isolation.
 */
export const DropdownMenuContent = forwardRef<
  ComponentRef<typeof DropdownMenuPrimitive.Content>,
  DropdownMenuContentProps
>(function DropdownMenuContent(
  {
    className,
    sideOffset = 6,
    portalContainer,
    onCloseAutoFocus,
    onEscapeKeyDown,
    onKeyDown,
    ...props
  },
  ref,
): ReactElement | null {
  const overlay = useOverlayClose();
  const hiddenBehindModal = useHiddenBehindActiveModal(
    !overlay?.isModal,
    overlay?.overlayId,
    overlay?.ancestorIds,
  );
  const [contentEl, attachContentRef] = useOverlayContentRef<HTMLDivElement>();
  const mergedRef = useMergedRef(ref, attachContentRef);
  const { host: portalHost, bridge: portalBridge } = useStablePortalHost(
    portalContainer,
    (overlay ? overlay.open : Boolean(contentEl)) && !hiddenBehindModal,
  );

  useRegisterOverlayEscape(
    (event) => {
      onEscapeKeyDown?.(event);
      if (!event.defaultPrevented) {
        overlay?.close();
      }
    },
    hiddenBehindModal ? false : undefined,
    contentEl,
    portalContainer,
  );

  if (hiddenBehindModal) {
    return null;
  }

  return (
    <>
      {portalBridge}
      <DropdownMenuPortal container={portalHost}>
        <DropdownMenuPrimitive.Content
          ref={mergedRef}
          sideOffset={sideOffset}
          data-slot="dropdown-menu-content"
          onCloseAutoFocus={(event) => {
            if (
              !overlay?.isModal &&
              isHiddenBehindActiveModal(overlay?.overlayId, overlay?.ancestorIds)
            ) {
              event.preventDefault();
              return;
            }
            onCloseAutoFocus?.(event);
          }}
          onEscapeKeyDown={(event) => {
            stopOverlayKeyPropagation(event);
            if (delegateEscapeToDescendant(overlay?.overlayId, event)) {
              event.preventDefault();
              return;
            }
            onEscapeKeyDown?.(event);
          }}
          onKeyDown={(event) => {
            stopOverlayKeyPropagation(event);
            onKeyDown?.(event);
          }}
          className={cn(
            'z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-[12rem] overflow-x-hidden overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-popover outline-none motion-reduce:transition-none',
            className,
          )}
          {...props}
        />
      </DropdownMenuPortal>
    </>
  );
});

/** Props accepted by `DropdownMenuItem`. */
export interface DropdownMenuItemProps extends ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.Item
> {
  /** Indents the item label to align with indicator gutters. */
  inset?: boolean;
  /** Visual emphasis preset. */
  variant?: 'default' | 'destructive';
}

/** Actionable menu item (`role="menuitem"`). */
export const DropdownMenuItem = forwardRef<
  ComponentRef<typeof DropdownMenuPrimitive.Item>,
  DropdownMenuItemProps
>(function DropdownMenuItem(
  { className, inset, variant = 'default', ...props },
  ref,
): ReactElement {
  return (
    <DropdownMenuPrimitive.Item
      ref={ref}
      data-slot="dropdown-menu-item"
      data-variant={variant}
      className={cn(
        'relative flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm outline-none select-none transition-colors focus:bg-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[disabled]:pointer-events-none data-[disabled]:opacity-50 motion-reduce:transition-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
        variant === 'destructive'
          ? 'text-destructive-text focus:bg-destructive-soft'
          : 'text-popover-foreground focus:text-foreground',
        inset && 'pl-8',
        className,
      )}
      {...props}
    />
  );
});

/** Props accepted by `DropdownMenuCheckboxItem`. */
export type DropdownMenuCheckboxItemProps = ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.CheckboxItem
>;

/** Toggleable checkbox item inside `DropdownMenuContent`. */
export const DropdownMenuCheckboxItem = forwardRef<
  ComponentRef<typeof DropdownMenuPrimitive.CheckboxItem>,
  DropdownMenuCheckboxItemProps
>(function DropdownMenuCheckboxItem(
  { className, children, checked, asChild = false, ...props },
  ref,
): ReactElement {
  const indicator = (
    <span className="pointer-events-none absolute left-2.5 flex size-4 items-center justify-center">
      <DropdownMenuPrimitive.ItemIndicator>
        <Check className="size-4" aria-hidden="true" />
      </DropdownMenuPrimitive.ItemIndicator>
    </span>
  );
  return (
    <DropdownMenuPrimitive.CheckboxItem
      ref={ref}
      checked={checked}
      asChild={asChild}
      data-slot="dropdown-menu-checkbox-item"
      className={cn(
        'relative flex cursor-pointer items-center rounded-md py-2 pr-2.5 pl-8 text-sm text-popover-foreground outline-none select-none transition-colors focus:bg-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[disabled]:pointer-events-none data-[disabled]:opacity-50 motion-reduce:transition-none',
        className,
      )}
      {...props}
    >
      {asChild ? (
        injectSlotChildren(children, indicator)
      ) : (
        <>
          {indicator}
          {children}
        </>
      )}
    </DropdownMenuPrimitive.CheckboxItem>
  );
});

/** Props accepted by `DropdownMenuRadioItem`. */
export type DropdownMenuRadioItemProps = ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.RadioItem
>;

/** Exclusive radio item inside `DropdownMenuRadioGroup`. */
export const DropdownMenuRadioItem = forwardRef<
  ComponentRef<typeof DropdownMenuPrimitive.RadioItem>,
  DropdownMenuRadioItemProps
>(function DropdownMenuRadioItem(
  { className, children, asChild = false, ...props },
  ref,
): ReactElement {
  const indicator = (
    <span className="pointer-events-none absolute left-2.5 flex size-4 items-center justify-center">
      <DropdownMenuPrimitive.ItemIndicator>
        <Circle className="size-2 fill-current" aria-hidden="true" />
      </DropdownMenuPrimitive.ItemIndicator>
    </span>
  );
  return (
    <DropdownMenuPrimitive.RadioItem
      ref={ref}
      asChild={asChild}
      data-slot="dropdown-menu-radio-item"
      className={cn(
        'relative flex cursor-pointer items-center rounded-md py-2 pr-2.5 pl-8 text-sm text-popover-foreground outline-none select-none transition-colors focus:bg-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[disabled]:pointer-events-none data-[disabled]:opacity-50 motion-reduce:transition-none',
        className,
      )}
      {...props}
    >
      {asChild ? (
        injectSlotChildren(children, indicator)
      ) : (
        <>
          {indicator}
          {children}
        </>
      )}
    </DropdownMenuPrimitive.RadioItem>
  );
});

/** Props accepted by `DropdownMenuLabel`. */
export interface DropdownMenuLabelProps extends ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.Label
> {
  /** Indents the label to align with indicator gutters. */
  inset?: boolean;
}

/** Non-interactive section heading inside `DropdownMenuContent`. */
export const DropdownMenuLabel = forwardRef<
  ComponentRef<typeof DropdownMenuPrimitive.Label>,
  DropdownMenuLabelProps
>(function DropdownMenuLabel({ className, inset, ...props }, ref): ReactElement {
  return (
    <DropdownMenuPrimitive.Label
      ref={ref}
      data-slot="dropdown-menu-label"
      className={cn(
        'px-2.5 py-1.5 text-xs font-medium text-muted-foreground',
        inset && 'pl-8',
        className,
      )}
      {...props}
    />
  );
});

/** Props accepted by `DropdownMenuSeparator`. */
export type DropdownMenuSeparatorProps = ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.Separator
>;

/** Hairline divider separating groups inside `DropdownMenuContent`. */
export const DropdownMenuSeparator = forwardRef<
  ComponentRef<typeof DropdownMenuPrimitive.Separator>,
  DropdownMenuSeparatorProps
>(function DropdownMenuSeparator({ className, ...props }, ref): ReactElement {
  return (
    <DropdownMenuPrimitive.Separator
      ref={ref}
      data-slot="dropdown-menu-separator"
      className={cn('-mx-1 my-1 h-px bg-border', className)}
      {...props}
    />
  );
});

/** Props accepted by `DropdownMenuShortcut`. */
export type DropdownMenuShortcutProps = HTMLAttributes<HTMLSpanElement>;

/** Right-aligned keyboard hint rendered inside a `DropdownMenuItem`. */
export function DropdownMenuShortcut({
  className,
  ...props
}: DropdownMenuShortcutProps): ReactElement {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn('ml-auto font-mono text-xs tracking-widest text-muted-foreground', className)}
      {...props}
    />
  );
}
