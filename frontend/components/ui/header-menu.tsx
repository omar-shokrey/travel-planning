'use client';

import { type ReactNode, useId, useRef } from 'react';
import { cn } from '@/lib/cn';

interface HeaderMenuProps {
  /** What the button opens, such as "Account". */
  label: string;
  /** What the button shows. */
  trigger: ReactNode;
  /** On the button and the panel, for example to hide both on wide screens. */
  className?: string;
  children: ReactNode;
}

/**
 * A round header button that opens a small panel under the header. The panel
 * is a browser popover: Esc and a click outside close it, and the button says
 * if it is open. We only close it after a choice.
 */
export function HeaderMenu({
  label,
  trigger,
  className,
  children,
}: HeaderMenuProps) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);

  return (
    <div className={className}>
      <button
        type="button"
        aria-label={label}
        popoverTarget={id}
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-pill text-text transition-[background-color,scale] enabled-hover:bg-surface-hover active:scale-95"
      >
        {trigger}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        onClick={(event) => {
          const { target } = event;
          if (target instanceof Element && target.closest('a, button')) {
            panel.current?.hidePopover();
          }
        }}
        className={cn(
          'fixed inset-auto top-[calc(var(--spacing-header)-0.25rem)] right-gutter m-0 max-h-[calc(100dvh-var(--spacing-header))] w-64 max-w-[calc(100%-2*var(--gutter))] overflow-y-auto rounded-card bg-surface p-2 text-text shadow-3',
          'transition-[opacity,display,overlay] transition-discrete not-open:opacity-0 starting:open:opacity-0',
        )}
      >
        {children}
      </div>
    </div>
  );
}
