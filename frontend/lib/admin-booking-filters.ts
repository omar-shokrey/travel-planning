import type { Schemas } from './api/types.ts';

export type BookingType = Schemas['BookingKind'];
export type BookingStatus = Schemas['AdminBookingResponseDto']['status'];

/** The filters of `/admin/bookings` (ACC-17), as the API names them. */
export interface AdminBookingFilters {
  type: BookingType | '';
  status: BookingStatus | '';
  /** `YYYY-MM-DD`, the day the booking was made (UTC), as typed. */
  from: string;
  to: string;
}

export const BOOKING_TYPES: { value: BookingType; label: string }[] = [
  { value: 'flight', label: 'Flights' },
  { value: 'hotel', label: 'Hotels' },
];

/** All five statuses (GEN-11), in the order a booking goes through them. */
export const BOOKING_STATUSES: { value: BookingStatus; label: string }[] = [
  { value: 'pending_payment', label: 'Pending payment' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' },
];

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/**
 * Reads the address of `/admin/bookings`. A type or status the API does not
 * know is dropped. The dates are kept as typed: the API checks them and its
 * message is shown next to the field.
 */
export function readAdminBookingFilters(query: Query): {
  filters: AdminBookingFilters;
  page: number;
} {
  const type = one(query.type);
  const status = one(query.status);
  const page = Number(one(query.page));
  return {
    filters: {
      type: BOOKING_TYPES.find(({ value }) => value === type)?.value ?? '',
      status:
        BOOKING_STATUSES.find(({ value }) => value === status)?.value ?? '',
      from: one(query.from),
      to: one(query.to),
    },
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The filters that are set, without the empty ones (the API refuses those). */
export function adminBookingParams(
  filters: AdminBookingFilters,
  page = 1,
): Record<string, string | number> {
  const params: Record<string, string | number> = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value),
  );
  if (page > 1) params.page = page;
  return params;
}

/** The address of a page of the list, with its filters, so it can be shared. */
export function adminBookingsHref(
  filters: AdminBookingFilters,
  page = 1,
): string {
  const search = new URLSearchParams(
    Object.entries(adminBookingParams(filters, page)).map(([key, value]) => [
      key,
      String(value),
    ]),
  ).toString();
  return search ? `/admin/bookings?${search}` : '/admin/bookings';
}

/** True when at least one filter is set. */
export function hasBookingFilters(filters: AdminBookingFilters): boolean {
  return Object.values(filters).some(Boolean);
}
