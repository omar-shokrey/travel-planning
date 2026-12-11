import type { ReactNode } from 'react';
import { Logo } from './logo';

interface StatusPageProps {
  title: string;
  /** One or two lines: what happened and what to do next. */
  description: string;
  /** One or two `LinkButton`s. */
  actions: ReactNode;
}

/** A whole page with one message, such as "Page not found". */
export function StatusPage({ title, description, actions }: StatusPageProps) {
  return (
    <div className="flex min-h-dvh flex-col px-gutter">
      <header className="flex h-header items-center">
        <Logo />
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-2 pb-header text-center">
        <h1 className="text-page-title">{title}</h1>
        <p className="max-w-prose text-text-2">{description}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {actions}
        </div>
      </main>
    </div>
  );
}
