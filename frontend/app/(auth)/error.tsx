'use client';

import { ErrorState } from '@/components/ui/error-state';

/** Replaces a page that failed. The logo, which links home, stays. */
export default function AuthError({ retry }: { retry: () => void }) {
  return (
    <ErrorState
      titleAs="h1"
      title="This page could not be loaded"
      onRetry={retry}
    />
  );
}
