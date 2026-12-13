'use client';

import { ErrorState } from '@/components/ui/error-state';
import { useRetry } from '@/lib/use-retry';

/** Shown when a console cannot load, for example without an answer of the API. */
export default function ConsoleError({ retry }: { retry: () => void }) {
  const onRetry = useRetry(retry);

  return (
    <main className="flex min-h-dvh items-center justify-center">
      <ErrorState
        titleAs="h1"
        title="This page could not be loaded"
        onRetry={onRetry}
      />
    </main>
  );
}
