import type { Schemas } from '@/lib/api/types';

/**
 * A flight booking as the API sends it. Swagger says it in words only: a flight
 * that no longer exists is `null`.
 */
export type FlightBooking = Omit<
  Schemas['FlightBookingDetailsResponseDto'],
  'flights'
> & { flights: (Schemas['FlightResponseDto'] | null)[] };

export type HotelReservation = Schemas['HotelReservationDetailsDto'];

export type BookingPolicies = Schemas['BookingPoliciesResponseDto'];
