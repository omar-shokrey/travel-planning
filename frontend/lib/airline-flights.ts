import type { Schemas } from './api/types.ts';
import { CABIN_LABELS, type CabinClass } from './cabin-class.ts';
import { fromMinorUnits, toMinorUnits } from './money-input.ts';

export type Flight = Schemas['FlightResponseDto'];
export type Cabin = Schemas['CabinResponseDto'];
export type Airport = Schemas['AirportResponseDto'];
export type FlightStatus = Schemas['FlightStatus'];

/** Every price is in the platform currency (PAY-04). */
export const PLATFORM_CURRENCY = 'EGP';

/** The limits of a cabin, as the API has them (flights.constants.ts). */
export const CABIN_SEATS_MAX = 1000;
export const CABIN_PRICE_MAX = 100_000_000;
export const CABIN_FREE_BAGS_MAX = 10;
export const CABIN_BAG_KG_MAX = 100;
/** FLIGHT_NUMBER_PATTERN of the API, after trimming and uppercasing. */
export const FLIGHT_NUMBER_PATTERN = /^[A-Z0-9]{2,10}$/;
/** How many flights a page of the list shows (the API's default). */
export const FLIGHTS_PER_PAGE = 10;

/** `Record` makes this complete: a new status fails the type check. */
export const FLIGHT_STATUS_LABELS: Record<FlightStatus, string> = {
  scheduled: 'Scheduled',
  departed: 'Departed',
  cancelled: 'Cancelled',
};

export const FLIGHT_STATUSES = Object.entries(FLIGHT_STATUS_LABELS).map(
  ([value, label]) => ({ value: value as FlightStatus, label }),
);

export const CABINS = Object.entries(CABIN_LABELS).map(([value, label]) => ({
  value: value as CabinClass,
  label,
}));

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/** Reads `/airline/flights?status=&page=`. A status the API does not know is dropped. */
export function readFlightFilters(query: Query): {
  status: FlightStatus | '';
  page: number;
} {
  const status = one(query.status);
  const page = Number(one(query.page));
  return {
    status: FLIGHT_STATUSES.find(({ value }) => value === status)?.value ?? '',
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The query of the API call: only what is set. */
export function flightListParams(
  status: FlightStatus | '',
  page = 1,
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (status) params.status = status;
  if (page > 1) params.page = page;
  return params;
}

/** The address of a page of the list, so it can be reloaded and shared. */
export function airlineFlightsHref(
  status: FlightStatus | '',
  page = 1,
): string {
  const search = new URLSearchParams(
    Object.entries(flightListParams(status, page)).map(([key, value]) => [
      key,
      String(value),
    ]),
  ).toString();
  return search ? `/airline/flights?${search}` : '/airline/flights';
}

/**
 * "Africa/Cairo, UTC+2": the airport's zone and its offset on that day, from
 * `Intl` (never computed by hand). `local` is the typed `YYYY-MM-DDTHH:mm`;
 * its noon is used, so the offset is the one of that date. Without a valid
 * date it is today's offset.
 */
export function zoneLabel(
  timeZone: string,
  local = '',
  now = new Date(),
): string {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(local)?.[0];
  const at = day ? new Date(`${day}T12:00:00Z`) : now;
  try {
    const name =
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        timeZoneName: 'shortOffset',
      })
        .formatToParts(Number.isNaN(at.getTime()) ? now : at)
        .find((part) => part.type === 'timeZoneName')?.value ?? '';
    const offset = name.replace(/^GMT/, 'UTC');
    return `${timeZone}, ${offset === 'UTC' ? 'UTC+0' : offset}`;
  } catch {
    return timeZone;
  }
}

/** "CAI, Cairo International Airport (Cairo, Egypt)" for an airport picker. */
export function airportLabel(airport: Airport): string {
  return `${airport.id}, ${airport.name} (${airport.cityName}, ${airport.countryName})`;
}

/** What a flight form holds, as typed. */
export interface FlightInput {
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureLocal: string;
  arrivalLocal: string;
}

/**
 * The checks that need no server: every field filled, a well-formed flight
 * number and two different airports. The time rules (future, arrival after
 * departure in UTC, a time that exists) need the zones: the API checks them.
 */
export function flightInputErrors(
  input: FlightInput,
  { withNumber = true } = {},
): Record<string, string> {
  const errors: Record<string, string> = {};
  const number = input.flightNumber.trim().toUpperCase();
  if (withNumber) {
    if (!number) errors.flightNumber = 'Enter the flight number.';
    else if (!FLIGHT_NUMBER_PATTERN.test(number))
      errors.flightNumber = 'Use 2 to 10 letters or digits, such as MS123.';
  }
  if (!input.departureAirport)
    errors.departureAirport = 'Choose the departure airport.';
  if (!input.arrivalAirport)
    errors.arrivalAirport = 'Choose the arrival airport.';
  else if (input.arrivalAirport === input.departureAirport)
    errors.arrivalAirport =
      'Choose an arrival airport other than the departure.';
  if (!input.departureLocal)
    errors.departureLocal = 'Enter the departure date and time.';
  if (!input.arrivalLocal)
    errors.arrivalLocal = 'Enter the arrival date and time.';
  return errors;
}

/** The body of `POST /api/flights`: the times exactly as typed, no `airlineId` or `status`. */
export function toCreateFlightBody(
  input: FlightInput,
): Schemas['CreateFlightDto'] {
  return {
    flightNumber: input.flightNumber.trim().toUpperCase(),
    departureAirport: input.departureAirport,
    arrivalAirport: input.arrivalAirport,
    departureLocal: input.departureLocal,
    arrivalLocal: input.arrivalLocal,
  };
}

/** `2027-06-15T14:30:00` from the API is `2027-06-15T14:30` in a date-time input. */
export function toInputLocal(local: string): string {
  return local.slice(0, 16);
}

/**
 * The body of `PATCH /api/flights/{id}`: only what changed, or `null` when
 * nothing did (the API answers 400 to an empty body). The airports are left
 * out when they are locked.
 */
export function flightChanges(
  flight: Flight,
  input: Omit<FlightInput, 'flightNumber'>,
  { airportsLocked = false } = {},
): Schemas['UpdateFlightDto'] | null {
  const body: Schemas['UpdateFlightDto'] = {};
  if (!airportsLocked) {
    if (input.departureAirport !== flight.departureAirport)
      body.departureAirport = input.departureAirport;
    if (input.arrivalAirport !== flight.arrivalAirport)
      body.arrivalAirport = input.arrivalAirport;
  }
  if (input.departureLocal !== toInputLocal(flight.departureLocal))
    body.departureLocal = input.departureLocal;
  if (input.arrivalLocal !== toInputLocal(flight.arrivalLocal))
    body.arrivalLocal = input.arrivalLocal;
  return Object.keys(body).length > 0 ? body : null;
}

/** True when the change moves a time: passengers are then notified (FLT-05). */
export function changesTimes(body: Schemas['UpdateFlightDto']): boolean {
  return body.departureLocal !== undefined || body.arrivalLocal !== undefined;
}

/** Seats booked or held in a cabin: the most the seat count can drop to. */
export function seatsTaken(
  cabin: Pick<Cabin, 'totalSeats' | 'availableSeats'>,
): number {
  return Math.max(0, cabin.totalSeats - cabin.availableSeats);
}

/**
 * Whether the airports are locked (FLT-05): a seat booked or held in any
 * cabin, or a booking of the flight. The API also answers 409 then.
 */
export function airportsLocked(
  flight: Pick<Flight, 'cabins'>,
  bookings: number,
): boolean {
  return bookings > 0 || flight.cabins.some((cabin) => seatsTaken(cabin) > 0);
}

/** The reason shown next to the locked airport fields. */
export const AIRPORTS_LOCKED_REASON =
  'The airports cannot change: this flight has bookings or seats held for payment.';

/** The cabins a flight does not have yet: each may be added once (FLT-04). */
export function cabinsLeft(flight: Pick<Flight, 'cabins'>): typeof CABINS {
  return CABINS.filter(
    ({ value }) => !flight.cabins.some((cabin) => cabin.cabin === value),
  );
}

/** What a cabin form holds, as typed. Money is in the currency's units. */
export interface CabinInput {
  totalSeats: string;
  price: string;
  freeBags: string;
  maxBagKg: string;
}

function wholeNumber(text: string): number | null {
  return /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;
}

/**
 * The cabin numbers, checked as the API checks them, with the price in cents
 * (PAY-04). `taken` is the seats already booked or held, when editing.
 */
export function readCabinInput(
  input: CabinInput,
  currency: string,
  taken = 0,
): {
  values: Omit<Schemas['CreateCabinDto'], 'cabin'>;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const totalSeats = wholeNumber(input.totalSeats);
  const lowest = Math.max(1, taken);
  if (
    totalSeats === null ||
    totalSeats < lowest ||
    totalSeats > CABIN_SEATS_MAX
  )
    errors.totalSeats =
      taken > 0
        ? `Enter a whole number from ${lowest} (seats already booked or held) to ${CABIN_SEATS_MAX}.`
        : `Enter a whole number from 1 to ${CABIN_SEATS_MAX}.`;
  const price = toMinorUnits(input.price, currency);
  if (price === null || price < 1 || price > CABIN_PRICE_MAX)
    errors.price = `Enter a price above 0, up to ${fromMinorUnits(CABIN_PRICE_MAX, currency)} ${currency}.`;
  const freeBags = wholeNumber(input.freeBags);
  if (freeBags === null || freeBags > CABIN_FREE_BAGS_MAX)
    errors.freeBags = `Enter a whole number from 0 to ${CABIN_FREE_BAGS_MAX}.`;
  const maxBagKg = wholeNumber(input.maxBagKg);
  if (maxBagKg === null || maxBagKg < 1 || maxBagKg > CABIN_BAG_KG_MAX)
    errors.maxBagKg = `Enter a whole number of kg from 1 to ${CABIN_BAG_KG_MAX}.`;
  return {
    values: {
      totalSeats: totalSeats ?? 0,
      price: price ?? 0,
      freeBags: freeBags ?? 0,
      maxBagKg: maxBagKg ?? 0,
    },
    errors,
  };
}

/** The body of `PATCH …/cabins/{cabinId}`: only what changed, or `null`. */
export function cabinChanges(
  cabin: Cabin,
  values: Omit<Schemas['CreateCabinDto'], 'cabin'>,
): Schemas['UpdateCabinDto'] | null {
  const body: Schemas['UpdateCabinDto'] = {};
  for (const key of ['totalSeats', 'price', 'freeBags', 'maxBagKg'] as const)
    if (values[key] !== cabin[key]) body[key] = values[key];
  return Object.keys(body).length > 0 ? body : null;
}

/**
 * The API names its fields in its messages ("Departure local must be in the
 * future", "after departureLocal"). The form calls them Departure and Arrival.
 */
export function flightMessage(message: string | undefined): string | undefined {
  if (!message) return message;
  return message
    .replace(/^Departure local\b/, 'The departure')
    .replace(/^Arrival local\b/, 'The arrival')
    .replace(/^Departure airport\b/, 'The departure airport')
    .replace(/^Arrival airport\b/, 'The arrival airport')
    .replace(/\bdepartureLocal\b/g, 'the departure')
    .replace(/\barrivalLocal\b/g, 'the arrival')
    .replace(/\bdepartureAirport\b/g, 'the departure airport')
    .replace(/\barrivalAirport\b/g, 'the arrival airport');
}

/** The text of the cancel confirmation, with the real number of bookings (FLT-06). */
export function cancelDescription(confirmed: number): string {
  const bookings =
    confirmed === 0
      ? 'It has no confirmed bookings. Seats held for payment are released.'
      : confirmed === 1
        ? 'Its 1 confirmed booking is cancelled and refunded 100%. Its passengers are notified.'
        : `All ${confirmed} confirmed bookings are cancelled and refunded 100%. Passengers are notified.`;
  return `The flight is hidden from search and can no longer be booked. ${bookings} This cannot be undone.`;
}

/** The toast after cancelling, with the counts the API returned. */
export function cancelResult(result: {
  flight: { flightNumber: string };
  cancelledBookings: number;
  expiredHolds: number;
}): string {
  const plural = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? '' : 's'}`;
  return `${result.flight.flightNumber} is cancelled: ${plural(result.cancelledBookings, 'booking')} cancelled and refunded, ${plural(result.expiredHolds, 'hold')} released.`;
}

/** The confirmed bookings of a flight, from `GET /api/flights/{id}/bookings`. */
export function confirmedBookings(bookings: { status: string }[]): number {
  return bookings.filter(({ status }) => status === 'confirmed').length;
}
