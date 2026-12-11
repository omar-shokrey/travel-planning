import { FlightBookingStatus } from '../flight-bookings/enums/flight-booking-status.enum';

/**
 * The booking statuses the provider analytics count (BON-01): the bookings
 * that were paid. A cancelled one was paid too, and its refund is subtracted.
 * `pending_payment` and `expired` are left out: no money changed hands.
 * Flight bookings and hotel reservations use the same values (ACC-17 tests
 * that the two enums stay equal).
 */
export const COUNTED_BOOKING_STATUSES: readonly string[] = [
  FlightBookingStatus.Confirmed,
  FlightBookingStatus.Completed,
  FlightBookingStatus.Cancelled,
];
