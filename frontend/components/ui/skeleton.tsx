import { cn } from '@/lib/cn';

/**
 * A grey shape where content will appear. Give it the size of that content, so
 * nothing jumps. Screen readers skip it: the page says "Loading" once.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-field bg-surface-hover', className)}
    />
  );
}
