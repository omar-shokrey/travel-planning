import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** A raised surface that groups related content. */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={cn('rounded-card bg-surface p-6 shadow-2', className)}
    />
  );
}
