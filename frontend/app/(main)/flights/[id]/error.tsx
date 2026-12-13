'use client';

import { ErrorState } from '@/components/ui/error-state';
import { useRetry } from '@/lib/use-retry';

/** The API did not answer: the flight may be fine, so the page can be retried. */
export default function FlightError({ retry }: { retry: () => void }) {
  const onRetry = useRetry(retry);

  return (
    <ErrorState
      titleAs="h1"
      title="This flight could not be loaded"
      onRetry={onRetry}
      className="px-gutter"
    />
  );
}
