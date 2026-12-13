import type { ReactNode } from 'react';

/** A label and its value, inside a `<dl>`. */
export function Fact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-caption font-bold text-text-2">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}
