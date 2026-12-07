import { type ReactElement, type ReactNode } from 'react';
import {
  Checkbox,
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Label,
  PasswordInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingRow,
  Switch,
  Textarea,
} from './ui';

/** One selectable option inside `SettingSelectField`. */
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SettingTextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'password' | 'email' | 'datetime-local';
  hint?: ReactNode;
  error?: string | null;
  placeholder?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  inputMode?: 'numeric' | 'decimal';
  onBlur?: () => void;
  multiline?: boolean;
}

/**
 * Responsive text, password, or multiline setting field backed by UIS `SettingRow`,
 * `Field`, `Input`, `PasswordInput`, and `Textarea`.
 */
export function SettingTextField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  hint,
  error,
  placeholder,
  autoComplete,
  autoFocus,
  disabled,
  readOnly,
  inputMode,
  onBlur,
  multiline = false,
}: SettingTextFieldProps): ReactElement {
  const control = multiline ? (
    <Textarea
      id={id}
      rows={2}
      value={value}
      placeholder={placeholder}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      disabled={disabled}
      readOnly={readOnly}
      onBlur={onBlur}
      onChange={(event) => onChange(event.target.value)}
      className="min-h-0"
    />
  ) : type === 'password' ? (
    <PasswordInput
      id={id}
      value={value}
      placeholder={placeholder}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      disabled={disabled}
      readOnly={readOnly}
      onBlur={onBlur}
      onChange={(event) => onChange(event.target.value)}
    />
  ) : (
    <Input
      id={id}
      type={type}
      inputMode={inputMode}
      value={value}
      placeholder={placeholder}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      disabled={disabled}
      readOnly={readOnly}
      onBlur={onBlur}
      onChange={(event) => onChange(event.target.value)}
    />
  );

  return (
    <SettingRow
      title={label}
      value={type === 'password' && value ? '••••••••' : value}
      invalid={Boolean(error)}
      autoFocus={Boolean(autoFocus)}
    >
      <Field id={id} error={error}>
        <FieldLabel className="sr-only md:not-sr-only">{label}</FieldLabel>
        <FieldControl>{control}</FieldControl>
        {error && <FieldError />}
        {hint && <FieldDescription>{hint}</FieldDescription>}
      </Field>
    </SettingRow>
  );
}

/**
 * Responsive closed-list setting backed by UIS `SettingRow`, `Field`, and Radix `Select`.
 */
export function SettingSelectField({
  id,
  label,
  value,
  options,
  onChange,
  hint,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  hint?: ReactNode;
  disabled?: boolean;
}): ReactElement {
  const current = options.find((option) => option.value === value);

  return (
    <SettingRow title={label} value={current?.label ?? ''}>
      <Field id={id}>
        <FieldLabel className="sr-only md:not-sr-only">{label}</FieldLabel>
        <Select value={value} onValueChange={onChange} disabled={disabled}>
          <FieldControl>
            <SelectTrigger className="sm:max-w-xs">
              <SelectValue />
            </SelectTrigger>
          </FieldControl>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hint && <FieldDescription>{hint}</FieldDescription>}
      </Field>
    </SettingRow>
  );
}

/** Checkbox with clickable label and optional hint backed by UIS `Checkbox` and `Label`. */
export function LabeledCheckbox({
  id,
  label,
  hint,
  checked,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}): ReactElement {
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div>
      <div className="flex items-center gap-2.5">
        <Checkbox
          id={id}
          checked={checked}
          disabled={disabled}
          aria-describedby={hintId}
          onCheckedChange={(next) => onChange(next === true)}
        />
        <Label
          htmlFor={id}
          className={
            disabled
              ? 'cursor-not-allowed font-normal text-muted-foreground'
              : 'cursor-pointer font-normal text-foreground'
          }
        >
          {label}
        </Label>
      </div>
      {hint && (
        <p id={hintId} className="mt-1 ml-7 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Toggle switch with label and optional hint backed by UIS `Switch` and `Label`. */
export function LabeledSwitch({
  id,
  checked,
  onChange,
  label,
  hint,
  ariaLabel,
  disabled = false,
}: {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  hint?: ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
}): ReactElement {
  const hintId = id && hint ? `${id}-hint` : undefined;

  const control = (
    <Switch
      id={id}
      checked={checked}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-describedby={hintId}
      onCheckedChange={onChange}
    />
  );

  if (!label) return control;

  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        {id ? (
          <Label
            htmlFor={id}
            className={disabled ? 'cursor-not-allowed text-muted-foreground' : 'cursor-pointer'}
          >
            {label}
          </Label>
        ) : (
          <span className="block text-sm font-medium text-foreground">{label}</span>
        )}
        {hint && (
          <p id={hintId} className="mt-0.5 text-sm text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
      {control}
    </div>
  );
}
