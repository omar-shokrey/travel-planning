'use client';

import { ErrorState } from '@/components/ui/error-state';
import { useRetry } from '@/lib/use-retry';

/** Replaces a page that failed. The header and the footer stay usable. */
export default function MainError({ retry }: { retry: () => void }) {
  const onRetry = useRetry(retry);

  return (
    <ErrorState
      titleAs="h1"
      title="This page could not be loaded"
      onRetry={onRetry}
      className="px-gutter"
    />
  );
}
