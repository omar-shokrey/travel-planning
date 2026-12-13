import type { Schemas } from './api/types.ts';

type BookingKind = Schemas['BookingKind'];

/** Two days, `YYYY-MM-DD` in UTC, both included. */
export interface Period {
  from: string;
  to: string;
}

/** What `/admin/analytics` (BON-01) shows, as the API names it. */
export interface AnalyticsQuery extends Period {
  type: BookingKind | '';
}

/** The type tabs. The API filters on the booking type, not the provider type. */
export const ANALYTICS_TYPES: { value: BookingKind | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'flight', label: 'Airlines' },
  { value: 'hotel', label: 'Hotels' },
];

const DAY_MS = 24 * 60 * 60 * 1000;

const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

/** Today in UTC: the API counts a booking by the UTC day it was made. */
export function utcToday(now: Date = new Date()): string {
  return isoDay(now);
}

/** The last `count` days, today included. A UTC day is always 24 hours. */
export function lastDays(count: number, now: Date = new Date()): Period {
  return {
    from: isoDay(new Date(now.getTime() - (count - 1) * DAY_MS)),
    to: utcToday(now),
  };
}

/** From the first day of the current month to today. */
export function thisMonth(now: Date = new Date()): Period {
  const to = utcToday(now);
  return { from: `${to.slice(0, 8)}01`, to };
}

/** The period of an address that has none. */
export function defaultPeriod(now: Date = new Date()): Period {
  return lastDays(30, now);
}

export function periodPresets(
  now: Date = new Date(),
): { label: string; period: Period }[] {
  return [
    { label: 'Last 7 days', period: lastDays(7, now) },
    { label: 'Last 30 days', period: lastDays(30, now) },
    { label: 'This month', period: thisMonth(now) },
  ];
}

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/**
 * Reads the address of `/admin/analytics`. A type the API does not know is
 * dropped. The dates are kept as typed: the API checks them and its message is
 * shown next to the field.
 */
export function readAnalyticsQuery(query: Query): {
  query: AnalyticsQuery;
  page: number;
} {
  const type = one(query.type);
  const page = Number(one(query.page));
  return {
    query: {
      from: one(query.from),
      to: one(query.to),
      type: ANALYTICS_TYPES.find(({ value }) => value === type)?.value ?? '',
    },
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** False when a date is missing: the page then uses the default period. */
export function hasPeriod({ from, to }: Period): boolean {
  return from !== '' && to !== '';
}

/** What the API needs, without an empty type (it refuses one). */
export function analyticsParams(
  { from, to, type }: AnalyticsQuery,
  page = 1,
): Record<string, string | number> {
  return { from, to, ...(type && { type }), ...(page > 1 && { page }) };
}

/** The address of a page of the providers, so it can be shared. */
export function analyticsHref(query: AnalyticsQuery, page = 1): string {
  const search = new URLSearchParams(
    Object.entries(analyticsParams(query, page)).map(([key, value]) => [
      key,
      String(value),
    ]),
  );
  return `/admin/analytics?${search}`;
}
