import { cn } from '@/lib/cn';

/**
 * A grey shape where content will appear. Give it the size of that content, so
 * nothing jumps. Screen readers skip it: the page says "Loading" once.
 */
export function Skeleton({
  shape = 'field',
  className,
}: {
  /** The corners of what it stands for: a field, or a card such as a photo. */
  shape?: 'field' | 'card';
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        'animate-pulse bg-surface-hover',
        shape === 'card' ? 'rounded-card' : 'rounded-field',
        className,
      )}
    />
  );
}
