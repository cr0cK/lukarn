import { Slot } from '@radix-ui/react-slot';
import {
  Children,
  createContext,
  forwardRef,
  type HTMLAttributes,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { cn } from '@/lib/cn';
import { Label, type LabelProps } from './label';

interface FieldContextValue {
  controlId: string;
  descriptionId: string;
  errorId: string;
  error: string | null | undefined;
  hasError: boolean;
  hasDescription: boolean;
  setChildId: (id: string | undefined) => void;
  setHasDescription: (present: boolean) => void;
  setHasInlineError: (present: boolean) => void;
}

const FieldContext = createContext<FieldContextValue | null>(null);

function useFieldContext(component: string): FieldContextValue {
  const ctx = useContext(FieldContext);
  if (!ctx) {
    throw new Error(`${component} must be rendered inside <Field>`);
  }
  return ctx;
}

/** Props accepted by the UIS `Field` container. */
export interface FieldProps extends HTMLAttributes<HTMLDivElement> {
  /** Optional explicit control ID; overridden if the slotted control supplies its own `id`. */
  id?: string;
  /** Validation error message displayed by `<FieldError />` and wired to `aria-invalid`. */
  error?: string | null;
}

/** Composable form field wrapper coordinating label association, hint/error descriptions, and invalid state. */
export function Field({ id, error, className, children, ...props }: FieldProps): ReactElement {
  const generatedId = useId();
  const [childId, setChildId] = useState<string | undefined>(undefined);
  const [hasDescription, setHasDescription] = useState(false);
  const [hasInlineError, setHasInlineError] = useState(false);

  const controlId = childId ?? id ?? generatedId;
  const descriptionId = `${controlId}-description`;
  const errorId = `${controlId}-error`;
  const hasError = Boolean(error) || hasInlineError;

  const value = useMemo<FieldContextValue>(
    () => ({
      controlId,
      descriptionId,
      errorId,
      error,
      hasError,
      hasDescription,
      setChildId,
      setHasDescription,
      setHasInlineError,
    }),
    [controlId, descriptionId, errorId, error, hasError, hasDescription],
  );

  return (
    <FieldContext.Provider value={value}>
      <div data-slot="field" className={cn('grid gap-1.5', className)} {...props}>
        {children}
      </div>
    </FieldContext.Provider>
  );
}

/** Props accepted by `FieldLabel`. */
export type FieldLabelProps = LabelProps;

/** Label bound automatically to its enclosing `Field` control via `htmlFor`. */
export const FieldLabel = forwardRef<HTMLLabelElement, FieldLabelProps>(function FieldLabel(
  { htmlFor, ...props },
  ref,
): ReactElement {
  const ctx = useFieldContext('FieldLabel');
  return <Label ref={ref} htmlFor={htmlFor ?? ctx.controlId} {...props} />;
});

/** Props accepted by `FieldControl`. */
export interface FieldControlProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

interface SlottableControlProps {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false';
}

function mergeDescribedBy(...values: Array<string | undefined>): string | undefined {
  const seen = new Set<string>();
  for (const entry of values) {
    if (!entry) continue;
    for (const token of entry.split(/\s+/)) {
      if (token) seen.add(token);
    }
  }
  return seen.size > 0 ? [...seen].join(' ') : undefined;
}

/**
 * Attaches `id`, `aria-invalid`, and merged `aria-describedby` directly onto the single
 * focusable control element (`<input>`, `<textarea>`, `PasswordInput`, or `SelectTrigger`).
 */
export const FieldControl = forwardRef<HTMLElement, FieldControlProps>(function FieldControl(
  { children, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalidProp, ...props },
  ref,
): ReactElement {
  const ctx = useFieldContext('FieldControl');
  const singleChild = Children.only(children);
  const childProps = isValidElement<SlottableControlProps>(singleChild)
    ? singleChild.props
    : undefined;
  const ownId = childProps?.id;

  useLayoutEffect(() => {
    ctx.setChildId(ownId);
    return () => ctx.setChildId(undefined);
  }, [ownId, ctx]);

  const controlId = ownId ?? ctx.controlId;
  const mergedDescribedBy = mergeDescribedBy(
    ariaDescribedBy,
    childProps?.['aria-describedby'],
    ctx.hasError ? ctx.errorId : undefined,
    ctx.hasDescription ? ctx.descriptionId : undefined,
  );
  const ariaInvalid = ctx.hasError ? true : (ariaInvalidProp ?? childProps?.['aria-invalid']);

  return (
    <Slot
      ref={ref}
      id={controlId}
      aria-describedby={mergedDescribedBy}
      aria-invalid={ariaInvalid}
      {...props}
    >
      {singleChild}
    </Slot>
  );
});

/** Props accepted by `FieldDescription`. */
export type FieldDescriptionProps = HTMLAttributes<HTMLParagraphElement>;

/** Helper description linked to the field control via `aria-describedby`. */
export function FieldDescription({
  id,
  className,
  children,
  ...props
}: FieldDescriptionProps): ReactElement | null {
  const ctx = useFieldContext('FieldDescription');
  const hasContent = children !== null && children !== undefined && children !== false;

  useLayoutEffect(() => {
    ctx.setHasDescription(hasContent);
    return () => ctx.setHasDescription(false);
  }, [hasContent, ctx]);

  if (!hasContent) return null;

  return (
    <p
      id={id ?? ctx.descriptionId}
      data-slot="field-description"
      className={cn('text-xs text-muted-foreground', className)}
      {...props}
    >
      {children}
    </p>
  );
}

/** Props accepted by `FieldError`. */
export type FieldErrorProps = HTMLAttributes<HTMLParagraphElement>;

/** Validation error message linked via `aria-describedby` and rendered in `--color-destructive-text`. */
export function FieldError({
  id,
  className,
  children,
  ...props
}: FieldErrorProps): ReactElement | null {
  const ctx = useFieldContext('FieldError');
  const hasInlineChildren =
    children !== null && children !== undefined && children !== false && children !== '';

  useLayoutEffect(() => {
    ctx.setHasInlineError(hasInlineChildren);
    return () => ctx.setHasInlineError(false);
  }, [hasInlineChildren, ctx]);

  const content = hasInlineChildren ? children : ctx.error;
  if (!content) return null;

  return (
    <p
      id={id ?? ctx.errorId}
      role="alert"
      data-slot="field-error"
      className={cn('text-xs text-destructive-text', className)}
      {...props}
    >
      {content}
    </p>
  );
}
