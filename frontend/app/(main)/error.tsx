'use client';

import { ErrorState } from '@/components/ui/error-state';

/** Replaces a page that failed. The header and the footer stay usable. */
export default function MainError({ retry }: { retry: () => void }) {
  return (
    <ErrorState
      titleAs="h1"
      title="This page could not be loaded"
      onRetry={retry}
      className="px-gutter"
    />
  );
}
