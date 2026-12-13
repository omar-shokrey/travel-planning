import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

interface ChipProps extends Omit<ComponentProps<'button'>, 'aria-pressed'> {
  /** The filter is on. Screen readers hear "pressed". */
  pressed: boolean;
}

/** A filter that is on or off, such as "Free cancellation". */
export function Chip({
  pressed,
  type = 'button',
  className,
  ...props
}: ChipProps) {
  return (
    <button
      {...props}
      type={type}
      aria-pressed={pressed}
      className={cn(
        // 36px to look at, 44px to hit, like the small button.
        'relative inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-chip border px-4 text-small whitespace-nowrap transition-[background-color,scale] after:absolute after:inset-x-0 after:-inset-y-1.25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        pressed
          ? 'border-ink bg-ink text-on-ink enabled-hover:bg-ink-hover'
          : 'border-field-border bg-surface text-text enabled-hover:bg-surface-hover',
        className,
      )}
    />
  );
}
