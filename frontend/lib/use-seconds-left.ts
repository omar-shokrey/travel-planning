import { useSyncExternalStore } from 'react';
import { holdSecondsLeft } from './payment';

const ONE_SECOND_MS = 1000;

function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, ONE_SECOND_MS);
  return () => clearInterval(timer);
}

/** The whole second of the clock: stable between ticks, as a snapshot must be. */
const snapshot = () => Math.floor(Date.now() / ONE_SECOND_MS);
const serverSnapshot = () => null;

/**
 * The seconds left until `end` (an ISO moment), counted down once a second
 * (PAY-01). It is `null` on the server and while the page hydrates: the clock
 * of the visitor is not known there, and both must render the same text.
 */
export function useSecondsLeft(end: string): number | null {
  const second = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return second === null ? null : holdSecondsLeft(end, second * ONE_SECOND_MS);
}
