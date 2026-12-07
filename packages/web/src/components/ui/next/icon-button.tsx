import {
  type ButtonHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  useEffect,
  useState,
} from 'react';
import { cn } from '@/lib/cn';
import { Button } from './button';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

/** Placement side of an `IconButton` tooltip relative to its trigger. */
export type IconButtonTooltipSide = 'top' | 'bottom';

/** Visual tone when an `IconButton` is in its toggled/active state. */
export type IconButtonActiveTone = 'default' | 'gold' | 'accent';

/** Surface style for an `IconButton`. */
export type IconButtonSurface = 'outline' | 'ghost' | 'stage';

/** Props accepted by the accessible UIS `IconButton` primitive. */
export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'title' | 'children'
> {
  /** Accessible button name and tooltip label. */
  label: string;
  /** Vector icon rendered inside the button. */
  children: ReactNode;
  /** Marks the button as toggled on. */
  active?: boolean;
  /** Visual tone applied while `active` is true (default: `'default'`). */
  activeTone?: IconButtonActiveTone;
  /** Surface preset (`'outline'` for bars, `'ghost'` for subtle rows, `'stage'` for dark viewer chrome). */
  surface?: IconButtonSurface;
  /** Button size preset (`'icon'` 36px or `'icon-sm'` 32px). */
  size?: 'icon' | 'icon-sm';
  /** Optional numeric badge displayed in the top-right corner when `> 0`. */
  badgeCount?: number;
  /** Badge colour tone (default: `'accent'`). */
  badgeTone?: 'accent' | 'gold' | 'neutral';
  /** Displays a small status indicator dot when no count badge is shown. */
  statusDot?: boolean;
  /** Tooltip side (default: `'bottom'`). */
  tooltipSide?: IconButtonTooltipSide;
  /** Suppresses the tooltip bubble when an attached menu or popover is open. */
  hideTooltip?: boolean;
  /** Optional portal mount target forwarded to `TooltipContent` (e.g. Lightbox `.theme-dark` island). */
  portalContainer?: HTMLElement | null;
  ref?: Ref<HTMLButtonElement>;
}

const SURFACE_CLASSES: Record<IconButtonSurface, string> = {
  outline:
    'border border-input-border bg-input text-muted-foreground hover:bg-input-hover hover:text-foreground',
  ghost:
    'border border-transparent bg-transparent text-muted-foreground hover:bg-tint hover:text-foreground',
  stage: 'border border-tint-strong bg-tint text-foreground hover:bg-tint-strong',
};

const ACTIVE_TONE_CLASSES: Record<IconButtonActiveTone, string> = {
  default: 'border-border bg-secondary text-secondary-foreground hover:bg-tint-strong',
  gold: 'border-warning-text bg-warning-soft text-warning-text hover:bg-warning-soft',
  accent: 'border-primary bg-primary-soft text-primary hover:bg-primary-soft',
};

const BADGE_TONE_CLASSES: Record<'accent' | 'gold' | 'neutral', string> = {
  accent: 'bg-primary text-primary-foreground',
  gold: 'border border-warning-text bg-warning-soft text-warning-text',
  neutral: 'bg-secondary text-secondary-foreground',
};

/**
 * Circular vector icon action combining `Button` and Radix `Tooltip` with
 * optional count badges, status dot, and dark-island `portalContainer` support.
 */
export function IconButton({
  label,
  children,
  active = false,
  activeTone = 'default',
  surface = 'outline',
  size = 'icon',
  badgeCount,
  badgeTone = 'accent',
  statusDot = false,
  tooltipSide = 'bottom',
  hideTooltip = false,
  portalContainer,
  className,
  type = 'button',
  ref,
  ...rest
}: IconButtonProps): ReactElement {
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const stateClasses = active ? ACTIVE_TONE_CLASSES[activeTone] : SURFACE_CLASSES[surface];
  const showCount = typeof badgeCount === 'number' && badgeCount > 0;
  const suppressed = hideTooltip || !label;

  useEffect(() => {
    if (suppressed && tooltipOpen) {
      setTooltipOpen(false);
    }
  }, [suppressed, tooltipOpen]);

  return (
    <Tooltip
      // Keep TooltipTrigger permanently mounted around the Button so toggling
      // `hideTooltip` never unmounts the trigger DOM node or drops focus.
      open={suppressed ? false : tooltipOpen}
      onOpenChange={(nextOpen) => {
        if (!suppressed) setTooltipOpen(nextOpen);
      }}
    >
      <TooltipTrigger asChild>
        <Button
          ref={ref}
          type={type}
          variant="ghost"
          size={size}
          aria-label={label}
          className={cn('relative shrink-0 rounded-full', stateClasses, className)}
          {...rest}
        >
          {children}
          {showCount && (
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-xs leading-none font-semibold',
                BADGE_TONE_CLASSES[badgeTone],
              )}
            >
              {badgeCount > 99 ? '99+' : badgeCount}
            </span>
          )}
          {!showCount && statusDot && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0.5 right-0.5 size-2 rounded-full bg-success-text ring-2 ring-background"
            />
          )}
        </Button>
      </TooltipTrigger>
      {label && (
        <TooltipContent side={tooltipSide} portalContainer={portalContainer}>
          {label}
        </TooltipContent>
      )}
    </Tooltip>
  );
}
