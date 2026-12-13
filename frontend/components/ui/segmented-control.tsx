'use client';

import { type KeyboardEvent, type ReactNode, useId, useState } from 'react';
import { cn } from '@/lib/cn';

interface Segment {
  value: string;
  label: string;
  /** What the option shows below the control. */
  content: ReactNode;
}

interface SegmentedControlProps {
  /** What the options choose between. Read by screen readers. */
  label: string;
  /** Two to five options. */
  segments: Segment[];
  /** The option that is open at first. The first one if left out. */
  defaultValue?: string;
  className?: string;
}

/**
 * Switches between two to five views of the same place, such as "Flights" and
 * "Hotels". It is one Tab stop: the arrow keys move between the options. The
 * hidden views stay on the page, so what was typed in them is kept.
 */
export function SegmentedControl({
  label,
  segments,
  defaultValue = segments[0].value,
  className,
}: SegmentedControlProps) {
  const [selected, setSelected] = useState(defaultValue);
  const id = useId();
  const tabId = (value: string) => `${id}-tab-${value}`;
  const panelId = (value: string) => `${id}-panel-${value}`;

  function onKeyDown(event: KeyboardEvent) {
    const last = segments.length - 1;
    const current = segments.findIndex(({ value }) => value === selected);
    const target: Record<string, number> = {
      ArrowRight: current === last ? 0 : current + 1,
      ArrowLeft: current === 0 ? last : current - 1,
      Home: 0,
      End: last,
    };
    const next = segments[target[event.key]];
    if (!next) return;
    event.preventDefault();
    setSelected(next.value);
    document.getElementById(tabId(next.value))?.focus();
  }

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex w-fit gap-1 rounded-pill bg-surface-hover p-1"
      >
        {segments.map(({ value, label: text }) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={tabId(value)}
            aria-selected={value === selected}
            aria-controls={panelId(value)}
            tabIndex={value === selected ? 0 : -1}
            onClick={() => setSelected(value)}
            className={cn(
              'min-h-11 cursor-pointer rounded-pill px-5 font-semibold transition-[background-color,color]',
              value === selected
                ? 'bg-ink text-on-ink'
                : 'text-text-2 enabled-hover:text-text',
            )}
          >
            {text}
          </button>
        ))}
      </div>
      {segments.map(({ value, content }) => (
        <div
          key={value}
          role="tabpanel"
          id={panelId(value)}
          aria-labelledby={tabId(value)}
          hidden={value !== selected}
        >
          {content}
        </div>
      ))}
    </div>
  );
}
