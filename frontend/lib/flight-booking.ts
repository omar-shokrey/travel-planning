import type { Schemas } from './api/types.ts';
import type { CabinClass } from './cabin-class.ts';

/** The API's limit: every passenger of one booking, infants included (FLT-12). */
export const MAX_BOOKING_PASSENGERS = 18;

/** A passenger as typed in the form. Bags are text, as the fields give them. */
export interface PassengerDraft {
  /** Only for React: never sent. */
  key: number;
  fullName: string;
  dateOfBirth: string;
  passportNumber: string;
  bags: string;
  weightKg: string;
  returnBags: string;
  returnWeightKg: string;
}

export function emptyPassenger(key: number): PassengerDraft {
  return {
    key,
    fullName: '',
    dateOfBirth: '',
    passportNumber: '',
    bags: '0',
    weightKg: '',
    returnBags: '0',
    returnWeightKg: '',
  };
}

/** What one flight allows in extra bags, or `null` when its airline sells none. */
export interface BagRule {
  maxBags: number;
  maxBagKg: number;
  price: number;
  currency: string;
}

/**
 * The extra bags of a flight in a cabin (FLT-08, FLT-19): only when the airline
 * has a price and a maximum above 0. Each bag weighs at most the cabin's maximum.
 */
export function bagRule(
  flight: Pick<
    Schemas['FlightDetailsResponseDto'],
    'extraBagPrice' | 'extraBagCurrency' | 'maxExtraBags' | 'cabins'
  >,
  cabin: CabinClass,
): BagRule | null {
  const chosen = flight.cabins.find((candidate) => candidate.cabin === cabin);
  if (!chosen || flight.extraBagPrice === null || flight.maxExtraBags <= 0)
    return null;
  return {
    maxBags: flight.maxExtraBags,
    maxBagKg: chosen.maxBagKg,
    price: flight.extraBagPrice,
    currency: flight.extraBagCurrency,
  };
}

/** "up to 46 kg" for 2 bags of 23 kg: the most the bags may weigh together. */
export function weightHint(bags: number, rule: BagRule): string {
  return `Up to ${bags * rule.maxBagKg} kg in all (${rule.maxBagKg} kg a bag).`;
}

function bagsOf(text: string): number {
  const bags = Number(text);
  return Number.isInteger(bags) && bags > 0 ? bags : 0;
}

/**
 * The errors the form can name before it asks the API, by the API's field
 * names: chosen bags need their weight. Everything else is the API's to say.
 */
export function bagErrors(
  passengers: PassengerDraft[],
  roundTrip: boolean,
): Record<string, string> {
  const errors: Record<string, string> = {};
  passengers.forEach((passenger, index) => {
    if (bagsOf(passenger.bags) > 0 && passenger.weightKg.trim() === '')
      errors[`passengers.${index}.extraBags.weightKg`] =
        'Enter the total weight of the extra bags.';
    if (
      roundTrip &&
      bagsOf(passenger.returnBags) > 0 &&
      passenger.returnWeightKg.trim() === ''
    )
      errors[`passengers.${index}.returnExtraBags.weightKg`] =
        'Enter the total weight of the extra bags.';
  });
  return errors;
}

type HoldBody = Schemas['HoldFlightBookingDto'];

/**
 * The body of the summary and of the hold (FLT-19, FLT-21, FLT-22): what the
 * traveller typed, nothing else. No type, price, fee or seat count: the API
 * derives them. A passenger with no bags sends no `extraBags`.
 */
export function toHoldBody(
  booking: {
    flightId: string;
    cabin: CabinClass;
    returnFlightId?: string;
    returnCabin?: CabinClass;
  },
  passengers: PassengerDraft[],
): HoldBody {
  const roundTrip = Boolean(booking.returnFlightId && booking.returnCabin);
  return {
    flightId: booking.flightId,
    cabin: booking.cabin,
    passengers: passengers.map((passenger) => {
      const bags = bagsOf(passenger.bags);
      const returnBags = bagsOf(passenger.returnBags);
      return {
        fullName: passenger.fullName.trim(),
        dateOfBirth: passenger.dateOfBirth,
        passportNumber: passenger.passportNumber.trim(),
        ...(bags > 0 && {
          extraBags: { bags, weightKg: Number(passenger.weightKg) },
        }),
        ...(roundTrip &&
          returnBags > 0 && {
            returnExtraBags: {
              bags: returnBags,
              weightKg: Number(passenger.returnWeightKg),
            },
          }),
      };
    }),
    ...(roundTrip && {
      returnFlightId: booking.returnFlightId,
      returnCabin: booking.returnCabin,
    }),
  };
}

export const PASSENGER_TYPE_LABELS: Record<Schemas['PassengerType'], string> = {
  adult: 'Adult',
  child: 'Child',
  infant: 'Infant',
};

/** "2 adults, 1 infant": the counts the API derived, the zeros left out. */
export function describeCounts(
  counts: Schemas['PassengerCountsResponseDto'],
): string {
  const parts: [number, string, string][] = [
    [counts.adults, 'adult', 'adults'],
    [counts.children, 'child', 'children'],
    [counts.infants, 'infant', 'infants'],
  ];
  return parts
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => `${count} ${count === 1 ? one : many}`)
    .join(', ');
}

/** Where the payment of a held booking happens (#306, PAY-02). */
export function flightPaymentHref(bookingId: string): string {
  return `/payments/flight/${encodeURIComponent(bookingId)}`;
}

// The API has no error codes, so its messages are compared as it sends them.
/** NOT_ENOUGH_SEATS_MESSAGE in backend/src/flights/flight-seat-holds.service.ts */
const NOT_ENOUGH_SEATS = 'Not enough seats left in this cabin';
/** The prefix of returnFlightMessage() in backend/src/flight-bookings/flight-bookings.constants.ts */
const RETURN_FLIGHT = 'Return flight: ';
/** EMAIL_NOT_VERIFIED_MESSAGE in backend/src/auth/auth.constants.ts */
const EMAIL_NOT_VERIFIED = 'Verify your email address before booking';

/** An answer the form cannot put next to a field, and what to do about it. */
export interface BookingBlocker {
  kind: 'seats' | 'verify' | 'other';
  message: string;
}

/**
 * Why the API refused the summary or the hold (FLT-22, ACC-02): too few seats
 * on either flight, an unverified email, or another 409 or 403. `null` for any
 * other status, which the form shows as its own error.
 */
export function bookingBlocker(
  status: number,
  message: string,
): BookingBlocker | null {
  if (status !== 409 && status !== 403) return null;
  if (
    status === 409 &&
    (message === NOT_ENOUGH_SEATS ||
      message === RETURN_FLIGHT + NOT_ENOUGH_SEATS)
  )
    return { kind: 'seats', message };
  if (status === 403 && message === EMAIL_NOT_VERIFIED)
    return { kind: 'verify', message };
  return { kind: 'other', message };
}

/** Some messages of the API end in a full stop and some do not. */
export function asSentence(message: string): string {
  return message.endsWith('.') ? message : `${message}.`;
}
