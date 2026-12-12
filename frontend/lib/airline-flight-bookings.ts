import type { Schemas } from './api/types.ts';

export type FlightBooking = Schemas['FlightBookingOfFlightDto'];
type BookingStatus = FlightBooking['status'];

/**
 * The filter of `/airline/flights/{id}/bookings`. FLT-29 knows two statuses,
 * Confirmed and Cancelled. A completed booking is a confirmed one whose flight
 * has arrived, so it belongs to Confirmed: the same bookings that the API
 * counts in `passengerCount` and puts in the passenger list. `Record` makes
 * this complete: a new status fails the type check.
 */
export type BookingFilter = 'confirmed' | 'cancelled';

const FILTER_OF: Record<BookingStatus, BookingFilter> = {
  confirmed: 'confirmed',
  completed: 'confirmed',
  cancelled: 'cancelled',
};

export const BOOKING_FILTERS: { value: BookingFilter; label: string }[] = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled' },
];

type Query = Record<string, string | string[] | undefined>;

/** Reads `?status=`. A value that is not a filter is dropped: every booking is shown. */
export function readBookingFilter(query: Query): BookingFilter | '' {
  const status = Array.isArray(query.status) ? query.status[0] : query.status;
  return BOOKING_FILTERS.find(({ value }) => value === status)?.value ?? '';
}

/** The bookings of the API's answer that match the filter, in its order. */
export function filterBookings<T extends { status: BookingStatus }>(
  bookings: T[],
  filter: BookingFilter | '',
): T[] {
  return filter
    ? bookings.filter(({ status }) => FILTER_OF[status] === filter)
    : bookings;
}

/** The bookings page of a flight, without a filter. */
export function flightBookingsHref(flightId: string): string {
  return `/airline/flights/${encodeURIComponent(flightId)}/bookings`;
}

/** "142 passengers flying", from the API's `passengerCount`. */
export function passengersFlying(count: number): string {
  return `${count} ${count === 1 ? 'passenger' : 'passengers'} flying`;
}

/**
 * The name of the passenger list file: the one in `Content-Disposition`. The
 * API's CORS setup does not expose that header, so the browser hides it; then
 * the same name is built from the flight.
 */
export function passengerListFileName(
  contentDisposition: string | null | undefined,
  flight: Pick<
    Schemas['FlightResponseDto'],
    'flightNumber' | 'departureDateLocal'
  >,
): string {
  return (
    /filename="([^"]+)"/.exec(contentDisposition ?? '')?.[1] ??
    `passengers-${flight.flightNumber}-${flight.departureDateLocal}.csv`
  );
}
