import type { Schemas } from './api/types.ts';

export type CabinClass = Schemas['CabinClass'];

/**
 * The name of each cabin (FLT-12). `Record` makes it complete: when
 * `npm run api:types` brings a new cabin, the type check fails until it has one.
 */
export const CABIN_LABELS: Record<CabinClass, string> = {
  economy: 'Economy',
  premium_economy: 'Premium economy',
  business: 'Business',
  first: 'First',
};

/** The name of a cabin, or the value as it came for one this version lacks. */
export function cabinLabel(cabin: string): string {
  return Object.hasOwn(CABIN_LABELS, cabin)
    ? CABIN_LABELS[cabin as CabinClass]
    : cabin.replaceAll('_', ' ');
}
