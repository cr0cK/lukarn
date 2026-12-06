import { Slot } from '@radix-ui/react-slot';
import {
  Children,
  cloneElement,
  createContext,
  forwardRef,
  Fragment,
  type HTMLAttributes,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/cn';
import { Label, type LabelProps } from './label';

interface FieldMetaValue {
  controlId: string;
  descriptionId: string;
  errorId: string;
  error: string | null | undefined;
  instanceId: string;
  renderToken: object;
}

interface FieldControlValue {
  controlId: string;
  hasError: boolean;
  activeDescriptionId: string | null;
  activeErrorId: string | null;
}

interface FieldActionsValue {
  setControlIdOverride: (id: string | undefined) => void;
  setDescriptionIdOverride: (id: string | null) => void;
  setErrorIdOverride: (id: string | null) => void;
  setHasInlineError: (present: boolean) => void;
}

const FieldMetaContext = createContext<FieldMetaValue | null>(null);
const FieldControlContext = createContext<FieldControlValue | null>(null);
const FieldActionsContext = createContext<FieldActionsValue | null>(null);

function useFieldMeta(component: string): FieldMetaValue {
  const ctx = useContext(FieldMetaContext);
  if (!ctx) {
    throw new Error(`${component} must be rendered inside <Field>`);
  }
  return ctx;
}

function useFieldControl(component: string): FieldControlValue {
  const ctx = useContext(FieldControlContext);
  if (!ctx) {
    throw new Error(`${component} must be rendered inside <Field>`);
  }
  return ctx;
}

function useFieldActions(component: string): FieldActionsValue {
  const ctx = useContext(FieldActionsContext);
  if (!ctx) {
    throw new Error(`${component} must be rendered inside <Field>`);
  }
  return ctx;
}

/** Props accepted by the UIS `Field` container. */
export interface FieldProps extends HTMLAttributes<HTMLDivElement> {
  /** Optional explicit control ID; overridden if the slotted control or `FieldControl` supplies its own `id`. */
  id?: string;
  /** Validation error message displayed by `<FieldError />` and wired to `aria-invalid`. */
  error?: string | null;
}

/** Composable form field wrapper coordinating label association, hint/error descriptions, and invalid state. */
export function Field(allProps: FieldProps): ReactElement {
  const { id, error, className, children, ...props } = allProps;
  const generatedId = useId();
  const mountedRef = useRef(true);
  const [controlIdOverride, setControlIdOverride] = useState<string | undefined>(undefined);
  const [descriptionIdOverride, setDescriptionIdOverride] = useState<string | null>(null);
  const [errorIdOverride, setErrorIdOverride] = useState<string | null>(null);
  const [hasInlineError, setHasInlineError] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      queueMicrotask(() => {
        if (!mountedRef.current) {
          propsRenderCache.delete(generatedId);
        }
      });
    };
  }, [generatedId]);

  const controlId = controlIdOverride ?? id ?? generatedId;
  const descriptionId = `${controlId}-description`;
  const errorId = `${controlId}-error`;
  const hasError = Boolean(error) || hasInlineError;
  const activeDescriptionId = descriptionIdOverride;
  const activeErrorId = hasError ? errorIdOverride : null;

  const meta = useMemo<FieldMetaValue>(
    () => ({
      controlId,
      descriptionId,
      errorId,
      error,
      instanceId: generatedId,
      renderToken: allProps,
    }),
    [controlId, descriptionId, errorId, error, generatedId, allProps],
  );

  const control = useMemo<FieldControlValue>(
    () => ({ controlId, hasError, activeDescriptionId, activeErrorId }),
    [controlId, hasError, activeDescriptionId, activeErrorId],
  );

  // Kept in a separate context with empty deps so child registration `useLayoutEffect`s
  // never re-trigger cleanup when field state updates.
  const actions = useMemo<FieldActionsValue>(
    () => ({
      setControlIdOverride,
      setDescriptionIdOverride,
      setErrorIdOverride,
      setHasInlineError,
    }),
    [],
  );

  return (
    <FieldActionsContext.Provider value={actions}>
      <FieldMetaContext.Provider value={meta}>
        <FieldControlContext.Provider value={control}>
          <div data-slot="field" className={cn('grid gap-1.5', className)} {...props}>
            {children}
          </div>
        </FieldControlContext.Provider>
      </FieldMetaContext.Provider>
    </FieldActionsContext.Provider>
  );
}

/** Props accepted by `FieldLabel`. */
export type FieldLabelProps = LabelProps;

/** Label bound automatically to its enclosing `Field` control via `htmlFor`. */
export const FieldLabel = forwardRef<HTMLLabelElement, FieldLabelProps>(function FieldLabel(
  { htmlFor, ...props },
  ref,
): ReactElement {
  const ctx = useFieldMeta('FieldLabel');
  return <Label ref={ref} htmlFor={htmlFor ?? ctx.controlId} {...props} />;
});

/** Props accepted by `FieldControl`. */
export interface FieldControlProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
}

interface SlottableControlProps {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: HTMLAttributes<HTMLElement>['aria-invalid'];
}

function mergeDescribedBy(...values: Array<string | null | undefined>): string | undefined {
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
  { children, id, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalidProp, ...props },
  ref,
): ReactElement {
  const ctx = useFieldControl('FieldControl');
  const actions = useFieldActions('FieldControl');
  const singleChild = Children.only(children);
  const childProps = isValidElement<SlottableControlProps>(singleChild)
    ? singleChild.props
    : undefined;
  const ownId = id ?? childProps?.id;

  useLayoutEffect(() => {
    actions.setControlIdOverride(ownId);
    return () => actions.setControlIdOverride(undefined);
  }, [ownId, actions]);

  const controlId = ownId ?? ctx.controlId;
  const mergedDescribedBy = mergeDescribedBy(
    ariaDescribedBy,
    childProps?.['aria-describedby'],
    ctx.activeErrorId,
    ctx.activeDescriptionId,
  );
  // Enclosing `Field` error always takes precedence over a child's `aria-invalid={false}`.
  const ariaInvalid = ctx.hasError ? true : (ariaInvalidProp ?? childProps?.['aria-invalid']);

  const slottedChild = isValidElement<SlottableControlProps>(singleChild)
    ? cloneElement(singleChild, {
        id: controlId,
        'aria-describedby': mergedDescribedBy,
        'aria-invalid': ariaInvalid,
      })
    : singleChild;

  return (
    <Slot
      ref={ref}
      id={controlId}
      aria-describedby={mergedDescribedBy}
      aria-invalid={ariaInvalid}
      {...props}
    >
      {slottedChild}
    </Slot>
  );
});

/** Props accepted by `FieldDescription`. */
export type FieldDescriptionProps = HTMLAttributes<HTMLParagraphElement>;

/** Helper description linked to the field control via `aria-describedby`. */
export function FieldDescription(allProps: FieldDescriptionProps): ReactElement | null {
  const { id, className, children: _children, ...props } = allProps;
  const ctx = useFieldMeta('FieldDescription');
  const actions = useFieldActions('FieldDescription');
  const normalized = useNormalizedChildren(allProps, ctx.instanceId, ctx.renderToken);
  const hasContent = normalized.hasContent;
  const effectiveId = id ?? ctx.descriptionId;

  useLayoutEffect(() => {
    actions.setDescriptionIdOverride(hasContent ? effectiveId : null);
    return () => actions.setDescriptionIdOverride(null);
  }, [hasContent, effectiveId, actions]);

  if (!hasContent) return null;

  return (
    <p
      id={effectiveId}
      data-slot="field-description"
      className={cn('text-xs text-muted-foreground', className)}
      {...props}
    >
      {normalized.node}
    </p>
  );
}

/** Props accepted by `FieldError`. */
export type FieldErrorProps = HTMLAttributes<HTMLParagraphElement>;

interface NormalizedNode {
  hasContent: boolean;
  node: ReactNode;
}

const oneShotSelfCache = new WeakMap<object, NormalizedNode>();
const inFlightWrapperCache = new WeakMap<object, NormalizedNode>();
const propsRenderCache = new Map<
  string,
  WeakMap<object, WeakMap<object, { result: NormalizedNode; iterators: object[] }>>
>();

function useNormalizedChildren(
  allProps: { children?: ReactNode },
  instanceId: string,
  renderToken: object,
): NormalizedNode {
  let instanceMap = propsRenderCache.get(instanceId);
  if (!instanceMap) {
    instanceMap = new WeakMap();
    propsRenderCache.set(instanceId, instanceMap);
  }
  let tokenMap = instanceMap.get(renderToken);
  if (!tokenMap) {
    tokenMap = new WeakMap();
    instanceMap.set(renderToken, tokenMap);
  }
  let entry = tokenMap.get(allProps);
  if (!entry) {
    const iterators: object[] = [];
    const result = normalizeRenderableNode(allProps.children, iterators);
    entry = { result, iterators };
    tokenMap.set(allProps, entry);
  }

  useEffect(() => {
    for (const key of entry.iterators) {
      inFlightWrapperCache.delete(key);
    }
  });

  return entry.result;
}

function isIterableNode(value: unknown): value is Iterable<ReactNode> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function'
  );
}

function normalizeRenderableNode(
  value: ReactNode | undefined,
  seenNonSelfIterators: object[],
): NormalizedNode {
  if (value === null || value === undefined || typeof value === 'boolean' || value === '') {
    return { hasContent: false, node: null };
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => normalizeRenderableNode(item, seenNonSelfIterators));
    const hasContent = items.some((entry) => entry.hasContent);
    if (!hasContent) return { hasContent: false, node: null };
    return { hasContent: true, node: items.map((entry) => entry.node) };
  }
  if (isValidElement<{ children?: ReactNode }>(value)) {
    if (value.type !== Fragment) return { hasContent: true, node: value };
    const normalized = normalizeRenderableNode(value.props.children, seenNonSelfIterators);
    if (!normalized.hasContent) return { hasContent: false, node: null };
    return { hasContent: true, node: cloneElement(value, undefined, normalized.node) };
  }
  if (typeof value !== 'string' && isIterableNode(value)) {
    const iterator = value[Symbol.iterator]();
    const isCacheableKey =
      (typeof iterator === 'object' && iterator !== null) || typeof iterator === 'function';
    const items: ReactNode[] = [];
    for (;;) {
      const step = iterator.next();
      if (step.done) break;
      items.push(step.value);
    }
    if (Object.is(iterator, value)) {
      if (items.length === 0) {
        const cached = oneShotSelfCache.get(iterator);
        if (cached) return cached;
      }
      const result = normalizeRenderableNode(items, seenNonSelfIterators);
      oneShotSelfCache.set(iterator, result);
      return result;
    }
    if (items.length === 0 && isCacheableKey) {
      const cached = inFlightWrapperCache.get(iterator);
      if (cached) {
        seenNonSelfIterators.push(iterator);
        return cached;
      }
    }
    const result = normalizeRenderableNode(items, seenNonSelfIterators);
    if (isCacheableKey) {
      inFlightWrapperCache.set(iterator, result);
      seenNonSelfIterators.push(iterator);
      queueMicrotask(() => {
        if (inFlightWrapperCache.get(iterator) === result) {
          inFlightWrapperCache.delete(iterator);
        }
      });
    }
    return result;
  }
  return { hasContent: true, node: value };
}

/** Validation error message linked via `aria-describedby` and rendered in `--color-destructive-text`. */
export function FieldError(allProps: FieldErrorProps): ReactElement | null {
  const { id, className, children: _children, ...props } = allProps;
  const ctx = useFieldMeta('FieldError');
  const actions = useFieldActions('FieldError');
  const normalizedInline = useNormalizedChildren(allProps, ctx.instanceId, ctx.renderToken);
  const hasInlineChildren = normalizedInline.hasContent;
  const resolved = hasInlineChildren ? normalizedInline : normalizeRenderableNode(ctx.error, []);
  const hasContent = resolved.hasContent;
  const effectiveId = id ?? ctx.errorId;

  useLayoutEffect(() => {
    actions.setHasInlineError(hasInlineChildren);
    actions.setErrorIdOverride(hasContent ? effectiveId : null);
    return () => {
      actions.setHasInlineError(false);
      actions.setErrorIdOverride(null);
    };
  }, [hasInlineChildren, hasContent, effectiveId, actions]);

  if (!hasContent) return null;

  return (
    <p
      id={effectiveId}
      role="alert"
      data-slot="field-error"
      className={cn('text-xs text-destructive-text', className)}
      {...props}
    >
      {resolved.node}
    </p>
  );
}
