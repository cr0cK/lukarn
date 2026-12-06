import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { type ButtonHTMLAttributes, type HTMLAttributes, type ReactElement, type Ref } from 'react';
import { cn } from '@/lib/cn';

/** Visual and sizing variants for the UIS `Button` primitive. */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none aria-busy:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground hover:bg-primary-hover hover:text-primary-hover-foreground',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-tint-strong',
        outline: 'border border-input-border bg-input text-foreground hover:bg-input-hover',
        ghost: 'bg-transparent text-foreground hover:bg-tint',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive-hover',
        link: 'bg-transparent text-foreground underline decoration-ring underline-offset-4 hover:decoration-foreground',
      },
      size: {
        sm: 'h-8 px-3 text-sm [&_svg]:size-3.5',
        md: 'h-9 px-3.5 text-sm',
        lg: 'h-10 px-4.5 text-sm',
        icon: 'size-9 p-0',
        'icon-sm': 'size-8 p-0 [&_svg]:size-3.5',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

/** Props accepted by native `<button>` usage of `Button`. */
export interface ButtonNativeProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Renders as a native `<button>`. */
  asChild?: false;
  /** Displays an inline spinner while disabling interaction and setting `aria-busy="true"`. */
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** Props accepted by slotted `asChild` usage of `Button`. */
export interface ButtonAsChildProps<T extends HTMLElement = HTMLElement>
  extends HTMLAttributes<T>, VariantProps<typeof buttonVariants> {
  /** Renders the button styles onto a single interactive child element via Radix `Slot`. */
  asChild: true;
  loading?: never;
  ref?: Ref<T>;
}

/** Props accepted by the UIS `Button` component. */
export type ButtonProps<T extends HTMLElement = HTMLButtonElement> =
  ButtonNativeProps | ButtonAsChildProps<T>;

/** Accessible action button with semantic brand/status variants, spinner loading state, and `asChild` support. */
export function Button<T extends HTMLElement = HTMLButtonElement>({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  ref,
  children,
  ...props
}: ButtonProps<T>): ReactElement {
  const classes = cn(buttonVariants({ variant, size }), className);

  if (asChild) {
    // Slotted usage delegates semantics to the single interactive child (e.g. `<a>` or `<Link>`)
    // without injecting native `<button>` attributes (`type`, `disabled`, or `loading`).
    const { type: _type, disabled: _disabled, ...slotProps } = props as Record<string, unknown>;
    return (
      <Slot ref={ref as Ref<HTMLElement>} data-slot="button" className={classes} {...slotProps}>
        {children}
      </Slot>
    );
  }

  const { disabled, type, 'aria-busy': ariaBusy, ...nativeProps } = props as ButtonNativeProps;

  return (
    <button
      ref={ref as Ref<HTMLButtonElement>}
      type={type ?? 'button'}
      data-slot="button"
      disabled={Boolean(disabled || loading)}
      className={classes}
      {...nativeProps}
      aria-busy={loading ? true : ariaBusy}
    >
      {loading && (
        <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
