import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import {
  type ComponentPropsWithoutRef,
  type ComponentRef,
  createContext,
  forwardRef,
  type ReactElement,
  useContext,
  useLayoutEffect,
} from 'react';
import { cn } from '@/lib/cn';
import {
  dispatchEscapeToTopOverlay,
  getDefaultPortalContainer,
  registerTooltipPortalHost,
  stopOverlayKeyPropagation,
  unregisterTooltipPortalHost,
  useMergedRef,
  useOverlayContentRef,
  useOverlayParentId,
  useStablePortalHost,
} from './overlay-keys';

const HasTooltipProviderContext = createContext(false);

/** Props accepted by `TooltipProvider`. */
export type TooltipProviderProps = ComponentPropsWithoutRef<typeof TooltipPrimitive.Provider>;

/** Root tooltip timing provider mounted once at the application root. */
export function TooltipProvider({
  delayDuration = 300,
  children,
  ...props
}: TooltipProviderProps): ReactElement {
  return (
    <HasTooltipProviderContext.Provider value={true}>
      <TooltipPrimitive.Provider delayDuration={delayDuration} {...props}>
        {children}
      </TooltipPrimitive.Provider>
    </HasTooltipProviderContext.Provider>
  );
}

/** Props accepted by `Tooltip`. */
export type TooltipProps = ComponentPropsWithoutRef<typeof TooltipPrimitive.Root>;

/** Hover/focus tooltip root backed by the root `TooltipProvider`. */
export function Tooltip(props: TooltipProps): ReactElement {
  const hasProvider = useContext(HasTooltipProviderContext);
  if (hasProvider) {
    return <TooltipPrimitive.Root {...props} />;
  }
  // Isolated component tests rendered outside `App.tsx` still function cleanly
  // without forcing a nested provider when the root provider is already mounted.
  return (
    <TooltipPrimitive.Provider delayDuration={300}>
      <TooltipPrimitive.Root {...props} />
    </TooltipPrimitive.Provider>
  );
}

/** Interactive trigger element for a `Tooltip`. */
export const TooltipTrigger = TooltipPrimitive.Trigger;

/** Props accepted by `TooltipContent`. */
export interface TooltipContentProps extends ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Content
> {
  /** Optional portal mount target (e.g. Lightbox's `.theme-dark` container). */
  portalContainer?: HTMLElement | null;
}

/** Floating tooltip bubble styled strictly with semantic popover tokens. */
export const TooltipContent = forwardRef<
  ComponentRef<typeof TooltipPrimitive.Content>,
  TooltipContentProps
>(function TooltipContent(
  { className, sideOffset = 6, portalContainer, onEscapeKeyDown, ...props },
  ref,
): ReactElement {
  const parentOverlayId = useOverlayParentId();
  const [contentEl, attachContentRef] = useOverlayContentRef<HTMLDivElement>();
  const mergedRef = useMergedRef(ref, attachContentRef);
  const { host: portalHost, bridge: portalBridge } = useStablePortalHost(
    portalContainer,
    Boolean(contentEl),
  );

  useLayoutEffect(() => {
    if (!contentEl || !portalHost) return;
    registerTooltipPortalHost(
      portalHost,
      parentOverlayId,
      portalContainer ?? getDefaultPortalContainer() ?? null,
    );
    return () => {
      unregisterTooltipPortalHost(portalHost);
    };
  }, [contentEl, portalHost, parentOverlayId, portalContainer]);

  return (
    <>
      {portalBridge}
      <TooltipPrimitive.Portal container={portalHost}>
        <TooltipPrimitive.Content
          ref={mergedRef}
          sideOffset={sideOffset}
          data-slot="tooltip-content"
          onEscapeKeyDown={(event) => {
            if (dispatchEscapeToTopOverlay(event)) {
              stopOverlayKeyPropagation(event);
              event.preventDefault();
              return;
            }
            onEscapeKeyDown?.(event);
          }}
          className={cn(
            'z-50 overflow-hidden rounded-md border border-border bg-popover px-2.5 py-1 text-xs font-medium text-popover-foreground shadow-popover select-none motion-reduce:transition-none',
            className,
          )}
          {...props}
        />
      </TooltipPrimitive.Portal>
    </>
  );
});
