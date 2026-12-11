'use client';

import { ErrorState } from '@/components/ui/error-state';

/** Shown when a console cannot load, for example without an answer of the API. */
export default function ConsoleError({ retry }: { retry: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <ErrorState
        titleAs="h1"
        title="This page could not be loaded"
        onRetry={retry}
      />
    </main>
  );
}
