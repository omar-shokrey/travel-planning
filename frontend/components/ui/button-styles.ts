import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-on-ink enabled-hover:bg-ink-hover',
  secondary:
    'border border-field-border bg-surface text-text enabled-hover:bg-surface-hover',
  ghost: 'text-text enabled-hover:bg-surface-hover',
  danger:
    'bg-danger-fill text-on-danger-fill enabled-hover:bg-danger-fill-hover',
};

const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-11 px-6',
  // 36px to look at, at least 44px to hit: ::after adds 5px above and below,
  // measured from inside the border.
  sm: 'relative min-h-9 px-4 after:absolute after:inset-x-0 after:-inset-y-1.25',
};

/** One look for `Button` (an action) and `LinkButton` (a navigation). */
export function buttonClass({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}): string {
  return cn(
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-field text-center font-semibold transition-[background-color,scale] active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100',
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}
