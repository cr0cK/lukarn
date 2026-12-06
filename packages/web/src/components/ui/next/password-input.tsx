import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, type InputHTMLAttributes, type ReactElement, useState } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import { Input } from './input';

/** Props accepted by the UIS `PasswordInput` component (`type` is managed internally). */
export type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/** Password field with a localized visibility toggle forwarding refs and field attributes to the inner `<input>`. */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className, disabled, ...props }, ref): ReactElement {
    const t = useT();
    const [revealed, setRevealed] = useState(false);
    const toggleLabel = t(revealed ? 'password.hide' : 'password.show');

    return (
      <div className="relative flex items-center">
        <Input
          ref={ref}
          type={revealed ? 'text' : 'password'}
          disabled={disabled}
          className={cn('pr-10', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setRevealed((current) => !current)}
          disabled={disabled}
          aria-label={toggleLabel}
          title={toggleLabel}
          className="absolute right-0.5 flex size-8 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-tint hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
        >
          {revealed ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    );
  },
);
