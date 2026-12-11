import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  title: string;
  /** One line: why it is empty or what to do next. */
  description: string;
  /** One action, usually a `LinkButton`. */
  action?: ReactNode;
  className?: string;
}

/** Shown when a list or a search has no results (GEN-04). */
export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 px-4 py-12 text-center',
        className,
      )}
    >
      <p className="text-section">{title}</p>
      <p className="max-w-prose text-text-2">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
