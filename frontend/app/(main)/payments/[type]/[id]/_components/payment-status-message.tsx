import type { ReactNode } from 'react';

/** A page with one message and what to do next, inside the site layout. */
export function PaymentStatusMessage({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-prose flex-col items-center gap-2 px-gutter py-16 text-center">
      <h1 className="text-page-title">{title}</h1>
      <p className="text-text-2">{description}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">{actions}</div>
    </div>
  );
}
