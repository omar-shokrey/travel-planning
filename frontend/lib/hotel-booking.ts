import type { Schemas } from './api/types.ts';
import { isEmailNotVerified } from './booking-messages.ts';

/** The API's limits (HTL-16): rooms of one reservation, and a child's age. */
export const MAX_BOOKING_ROOMS = 20;
export const CHILD_AGE_MAX = 17;

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

export interface HotelBookingQuery {
  checkIn: string;
  checkOut: string;
  /** The chosen rooms, each once, in the order chosen. */
  roomIds: string[];
}

/**
 * Reads what `hotelBookingHref()` (lib/hotel-details.ts) sends: `checkIn`,
 * `checkOut` and `rooms`, a comma-separated list of room ids.
 */
export function readHotelBookingQuery(query: Query): HotelBookingQuery {
  const roomIds = [
    ...new Set(
      one(query.rooms)
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAX_BOOKING_ROOMS);
  return {
    checkIn: one(query.checkIn),
    checkOut: one(query.checkOut),
    roomIds,
  };
}

/** The guests of one room as typed. A child's age is "" until it is chosen. */
export interface RoomGuests {
  roomId: string;
  adults: string;
  childAges: string[];
}

/** One adult in each room to start with: every room needs a guest. */
export function startGuests(roomIds: string[]): RoomGuests[] {
  return roomIds.map((roomId) => ({ roomId, adults: '1', childAges: [] }));
}

function adultsOf(guests: RoomGuests): number {
  const adults = Number(guests.adults);
  return Number.isInteger(adults) && adults > 0 ? adults : 0;
}

/**
 * What is wrong with the guests, by the field names of the API, checked while
 * they are typed (HTL-16): a whole number of adults, a guest in every room, no
 * more guests than the room takes, every child's age, and at least one adult
 * in the reservation (under `rooms`). The API checks all of it again.
 */
export function guestErrors(
  guests: RoomGuests[],
  rooms: Pick<
    Schemas['AvailableRoomResponseDto'],
    'id' | 'number' | 'maxOccupancy'
  >[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  const byId = new Map(rooms.map((room) => [room.id, room]));
  guests.forEach((room, index) => {
    const path = `rooms.${index}`;
    const text = room.adults.trim();
    const adults = Number(text);
    if (text === '' || !Number.isInteger(adults) || adults < 0) {
      errors[`${path}.adults`] = 'Enter a whole number of adults, 0 or more.';
      return;
    }
    const total = adults + room.childAges.length;
    const max = byId.get(room.roomId)?.maxOccupancy;
    if (total === 0)
      errors[`${path}.adults`] = 'Each room needs at least one guest.';
    else if (max !== undefined && total > max)
      errors[`${path}.adults`] =
        `This room takes at most ${max} ${max === 1 ? 'guest' : 'guests'}; you have ${total}.`;
    if (room.childAges.some((age) => age === ''))
      errors[`${path}.childAges`] = "Choose each child's age.";
  });
  if (
    guests.length > 0 &&
    !guests.some((room) => adultsOf(room) > 0) &&
    !Object.keys(errors).some((field) => field.endsWith('.adults'))
  )
    errors.rooms = 'A reservation needs at least one adult.';
  return errors;
}

/**
 * The body of `POST /api/hotel-bookings`: the stay and the guests, nothing the
 * API decides (no price, total, status or owner). No children is `childAges: []`,
 * the API's default.
 */
export function toBookingBody(
  hotelId: string,
  stay: { checkIn: string; checkOut: string },
  guests: RoomGuests[],
): Schemas['CreateHotelBookingDto'] {
  return {
    hotelId,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    rooms: guests.map((room) => ({
      roomId: room.roomId,
      adults: Number(room.adults),
      childAges: room.childAges.map(Number),
    })),
  };
}

/** The total of the chosen rooms: the sum of the API's own room totals. */
export function stayTotal(rooms: { totalPrice: number }[]): number {
  return rooms.reduce((sum, room) => sum + room.totalPrice, 0);
}

/** Where the payment of a held reservation happens (#306, PAY-02). */
export function hotelPaymentHref(bookingId: string): string {
  return `/payments/hotel/${encodeURIComponent(bookingId)}`;
}

/** An answer the form cannot put next to a field, and what to do about it. */
export interface HotelBookingBlocker {
  kind: 'taken' | 'verify' | 'other';
  message: string;
}

/**
 * Why the API refused the hold (HTL-18, ACC-02): the rooms, which is what every
 * 409 is about, an unverified email, or another 403. `null` for any other
 * status, which the form shows as its own error.
 */
export function hotelBookingBlocker(
  status: number,
  message: string,
): HotelBookingBlocker | null {
  if (status === 409) return { kind: 'taken', message };
  if (isEmailNotVerified(status, message)) return { kind: 'verify', message };
  if (status === 403) return { kind: 'other', message };
  return null;
}
