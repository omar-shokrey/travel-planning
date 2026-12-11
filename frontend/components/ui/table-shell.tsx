import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * The frame of a data table. `children` are a normal `<thead>` and `<tbody>`.
 * A wide table scrolls inside the frame, so the page itself never does. The
 * frame can take the focus, because arrow keys must be able to scroll it.
 */
export function TableShell({
  label,
  className,
  children,
}: {
  /** What the table lists. Read by screen readers. */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        'overflow-x-auto rounded-card bg-surface shadow-2',
        className,
      )}
    >
      <table className="w-full text-left [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_th]:whitespace-nowrap [&_tbody_tr]:border-t [&_tbody_tr]:border-border-soft [&_thead]:bg-surface-subtle [&_thead]:text-small [&_thead]:text-text-2">
        {children}
      </table>
    </div>
  );
}
