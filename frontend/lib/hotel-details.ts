/**
 * The address of `/hotels/[id]` (HTL-02, HTL-15, HTL-24). The dates, guests
 * and rooms keep the names of the hotel search (`lib/hotel-search.ts`), so a
 * card of the search opens the hotel with the same stay.
 */
export interface HotelStay {
  /** `YYYY-MM-DD`, as typed; the API checks them. */
  checkIn: string;
  checkOut: string;
  guests: string;
  rooms: string;
}

export interface HotelDetailsQuery {
  stay: HotelStay;
  /** Page of the free rooms (10 per page). */
  roomsPage: number;
  /** Page of the reviews (10 per page). */
  reviewPage: number;
}

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function pageOf(value: string | string[] | undefined): number {
  const page = Number(one(value));
  return Number.isInteger(page) && page > 1 ? page : 1;
}

export function readHotelDetailsQuery(query: Query): HotelDetailsQuery {
  return {
    stay: {
      checkIn: one(query.checkIn),
      checkOut: one(query.checkOut),
      guests: one(query.guests),
      rooms: one(query.rooms),
    },
    roomsPage: pageOf(query.roomsPage),
    reviewPage: pageOf(query.reviewPage),
  };
}

/** True when both dates are there: only then can the free rooms be asked. */
export function hasStayDates(stay: HotelStay): boolean {
  return stay.checkIn !== '' && stay.checkOut !== '';
}

/** The hotel page with its stay and pages, empty values and page 1 left out. */
export function hotelDetailsHref(
  hotelId: string,
  stay: HotelStay,
  pages: { roomsPage?: number; reviewPage?: number } = {},
): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries({ ...stay, ...pages })) {
    if (value !== undefined && value !== '' && value !== 1)
      params.set(name, String(value));
  }
  const search = params.toString();
  const path = `/hotels/${encodeURIComponent(hotelId)}`;
  return search ? `${path}?${search}` : path;
}

/** The hotel search with the same stay, for "back to search". */
export function hotelSearchBackHref(stay: HotelStay, cityId: string): string {
  const params = new URLSearchParams({ cityId });
  for (const [name, value] of Object.entries(stay))
    if (value) params.set(name, value);
  return `/hotels?${params.toString()}`;
}

/**
 * The booking page (#305, HTL-16) with the stay and the chosen rooms. There
 * `rooms` is the list of room ids, as the issue names it.
 */
export function hotelBookingHref(
  hotelId: string,
  stay: Pick<HotelStay, 'checkIn' | 'checkOut'>,
  roomIds: string[],
): string {
  const params = new URLSearchParams({
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    rooms: roomIds.join(','),
  });
  return `/hotels/${encodeURIComponent(hotelId)}/book?${params.toString()}`;
}

/** The total of the chosen rooms, in minor units, and how many guests fit. */
export function selectionSummary(
  rooms: { id: string; totalPrice: number; maxOccupancy: number }[],
  selected: ReadonlySet<string>,
): { count: number; total: number; capacity: number } {
  const chosen = rooms.filter(({ id }) => selected.has(id));
  return {
    count: chosen.length,
    total: chosen.reduce((sum, room) => sum + room.totalPrice, 0),
    capacity: chosen.reduce((sum, room) => sum + room.maxOccupancy, 0),
  };
}

function days(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

/**
 * A hotel's cancellation tiers in words (HTL-10): the tier with the highest
 * threshold that does not exceed the days left before check-in applies; with
 * none, there is no refund.
 */
export function describeStayTiers(
  tiers: { daysBefore: number; refundPercent: number }[],
): string[] {
  if (tiers.length === 0) return ['No refund if you cancel.'];
  const sorted = [...tiers].sort((a, b) => b.daysBefore - a.daysBefore);
  const lines = sorted.map(({ daysBefore, refundPercent }, index) => {
    const refund =
      refundPercent === 0 ? 'no refund' : `${refundPercent}% refund`;
    if (index === 0)
      return daysBefore === 0
        ? `Cancel any time before check-in: ${refund}.`
        : `Cancel ${days(daysBefore)} or more before check-in: ${refund}.`;
    const below = sorted[index - 1].daysBefore - 1;
    return below === daysBefore
      ? `Cancel ${days(daysBefore)} before check-in: ${refund}.`
      : `Cancel ${daysBefore} to ${days(below)} before check-in: ${refund}.`;
  });
  const lowest = sorted[sorted.length - 1].daysBefore;
  if (lowest > 0)
    lines.push(
      lowest === 1
        ? 'Cancel on the day of check-in: no refund.'
        : `Cancel less than ${days(lowest)} before check-in: no refund.`,
    );
  return lines;
}
