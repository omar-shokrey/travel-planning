import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label'> {
  /** What the button does. Screen readers read it, since there is no text. */
  label: string;
  /** `raised` sits on top of a photo. */
  variant?: 'plain' | 'raised';
}

/** A round 44px button that shows only an icon. */
export function IconButton({
  label,
  variant = 'plain',
  type = 'button',
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      className={cn(
        'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text transition-[background-color,scale] enabled-hover:bg-surface-hover active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        variant === 'raised' && 'bg-surface shadow-1',
        className,
      )}
    />
  );
}
