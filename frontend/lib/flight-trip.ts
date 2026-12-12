import type { Schemas } from './api/types.ts';
import { CABIN_LABELS, type CabinClass } from './cabin-class.ts';
import type { SearchQuery } from './flight-search.ts';

/** The same limit as the API: adults and children of one booking (FLT-11). */
const MAX_PASSENGERS = 9;

/** From here on the page says how few seats are left (FLT-17). */
const FEW_SEATS = 5;

const DAY_MS = 86_400_000;

/** What the address of a flight carries from the search to the booking. */
export interface TripChoice {
  cabin?: CabinClass;
  passengers: number;
  returnFlightId?: string;
  returnCabin?: CabinClass;
}

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function cabinOf(value: string): CabinClass | undefined {
  return Object.hasOwn(CABIN_LABELS, value) ? (value as CabinClass) : undefined;
}

/**
 * Reads `cabin`, `passengers`, `returnFlightId` and `returnCabin` (FLT-12). A
 * cabin or a number that cannot be right is dropped. A return cabin means
 * nothing without a return flight.
 */
export function readTripChoice(query: SearchQuery): TripChoice {
  const passengers = Number(one(query.passengers));
  const returnFlightId = one(query.returnFlightId) || undefined;
  return {
    cabin: cabinOf(one(query.cabin)),
    passengers:
      Number.isInteger(passengers) &&
      passengers >= 1 &&
      passengers <= MAX_PASSENGERS
        ? passengers
        : 1,
    returnFlightId,
    returnCabin: returnFlightId ? cabinOf(one(query.returnCabin)) : undefined,
  };
}

function withChoice(path: string, choice: TripChoice): string {
  const params = new URLSearchParams();
  if (choice.cabin) params.set('cabin', choice.cabin);
  params.set('passengers', String(choice.passengers));
  if (choice.returnFlightId) {
    params.set('returnFlightId', choice.returnFlightId);
    if (choice.returnCabin) params.set('returnCabin', choice.returnCabin);
  }
  return `${path}?${params.toString()}`;
}

/** The details page of a flight, with what is chosen so far. */
export function flightDetailsHref(id: string, choice: TripChoice): string {
  return withChoice(`/flights/${encodeURIComponent(id)}`, choice);
}

/** The booking page of a flight (FLT-19), with the same choice. */
export function flightBookingHref(id: string, choice: TripChoice): string {
  return withChoice(`/flights/${encodeURIComponent(id)}/book`, choice);
}

/** 115 minutes become "1 h 55 m", and 45 become "45 m". */
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  return hours === 0 ? `${total} m` : `${hours} h ${total % 60} m`;
}

/**
 * "+1 day" when the arrival is on a later date than the departure, each on the
 * calendar of its own airport, or `null` on the same date. A flight east over
 * the date line can also land a day earlier: "-1 day".
 */
export function arrivalDayNote(
  departureLocal: string,
  arrivalLocal: string,
): string | null {
  const days = Math.round(
    (Date.parse(arrivalLocal.slice(0, 10)) -
      Date.parse(departureLocal.slice(0, 10))) /
      DAY_MS,
  );
  if (!days) return null;
  return `${days > 0 ? '+' : '-'}${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'}`;
}

/** What to say about the seats of a cabin, and whether the party fits in it. */
export function seatsLeft(
  seats: number,
  passengers: number,
): { text: string; low: boolean; bookable: boolean } {
  if (seats <= 0) return { text: 'Sold out', low: false, bookable: false };
  const left = `${seats} ${seats === 1 ? 'seat' : 'seats'} left`;
  return seats < passengers
    ? {
        text: `${left}, too few for ${passengers} passengers`,
        low: true,
        bookable: false,
      }
    : { text: left, low: seats <= FEW_SEATS, bookable: true };
}

type Leg = Pick<
  Schemas['FlightDetailsResponseDto'],
  'departureAirport' | 'arrivalAirport' | 'departureAt' | 'arrivalAt'
>;

/**
 * Why two flights cannot be one round trip, or `null`: the rules the API checks
 * when they are booked (FLT-12). The UTC moments are compared, not local times.
 */
export function roundTripProblem(outbound: Leg, back: Leg): string | null {
  if (
    back.departureAirport !== outbound.arrivalAirport ||
    back.arrivalAirport !== outbound.departureAirport
  ) {
    return `The return flight must fly from ${outbound.arrivalAirport} to ${outbound.departureAirport}.`;
  }
  return Date.parse(back.departureAt) > Date.parse(outbound.arrivalAt)
    ? null
    : 'The return flight must leave after the outbound flight arrives.';
}
