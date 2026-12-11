import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import {
  type ButtonSize,
  type ButtonVariant,
  buttonClass,
} from './button-styles';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** The action is running: shows a spinner and blocks a second click. */
  loading?: boolean;
}

/**
 * An action on this page. Use one `primary` button per view, for the most
 * likely action. To open another page, use `LinkButton`.
 */
export function Button({
  variant,
  size,
  loading = false,
  disabled = false,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({
        variant,
        size,
        // A running action stays fully visible; only an unavailable one fades.
        className: cn(disabled && !loading && 'opacity-50', className),
      })}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
