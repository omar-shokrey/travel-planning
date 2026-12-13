'use client';

import { useSyncExternalStore } from 'react';
import { formatMoment } from '@/lib/format-date';

const subscribe = () => () => undefined;

/**
 * A moment of the API in the reader's own time zone. The server does not know
 * that zone, so it renders UTC; the browser shows its own zone once it runs.
 */
export function LocalMoment({ value }: { value: string }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return (
    <time dateTime={value}>
      {formatMoment(value, inBrowser ? undefined : 'UTC')}
    </time>
  );
}
