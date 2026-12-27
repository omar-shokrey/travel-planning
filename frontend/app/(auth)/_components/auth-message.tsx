'use client';

import { type ReactNode, useEffect, useRef } from 'react';

/**
 * What the card shows instead of a form: the result, and what to do next.
 * The heading gets the focus, so a screen reader reads the change.
 */
export function AuthMessage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="flex flex-col gap-4">
      <h1 ref={heading} tabIndex={-1} className="text-page-title outline-none">
        {title}
      </h1>
      {children}
    </div>
  );
}
