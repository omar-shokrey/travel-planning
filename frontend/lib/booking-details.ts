import type { Schemas } from './api/types.ts';
import type { CancellationEvent } from './cancellation-tiers.ts';
import { formatMoney } from './format-money.ts';

/** The details of one flight booking (FLT-25). */
export function flightBookingPageHref(bookingId: string): string {
  return `/trips/flights/${encodeURIComponent(bookingId)}`;
}

/** The details of one hotel reservation (HTL-20). */
export function hotelBookingPageHref(bookingId: string): string {
  return `/trips/hotels/${encodeURIComponent(bookingId)}`;
}

/**
 * Whether the Cancel button is shown (FLT-26): a confirmed booking whose first
 * flight still exists, was not cancelled by its airline and has not departed.
 * The return flight does not count. The API checks all of it again.
 */
export function canCancelFlight(
  booking: {
    status: Schemas['FlightBookingStatus'];
    flights: (Pick<
      Schemas['FlightResponseDto'],
      'departureAt' | 'status'
    > | null)[];
  },
  now: Date = new Date(),
): boolean {
  const first = booking.flights[0];
  return (
    booking.status === 'confirmed' &&
    Boolean(first) &&
    first?.status !== 'cancelled' &&
    Date.parse(first?.departureAt ?? '') > now.getTime()
  );
}

/**
 * Whether the Cancel button is shown (HTL-21): a confirmed reservation before
 * its check-in date. "Today" is the UTC day, as in the API.
 */
export function canCancelHotel(
  reservation: Pick<
    Schemas['HotelReservationDetailsDto'],
    'status' | 'checkIn'
  >,
  now: Date = new Date(),
): boolean {
  return (
    reservation.status === 'confirmed' &&
    now.toISOString().slice(0, 10) < reservation.checkIn
  );
}

/** What both previews of a cancellation have in common. */
export type CancellationPreview = Pick<
  Schemas['FlightBookingCancellationPreviewDto'],
  'refundAmount' | 'refundPercent' | 'daysRemaining' | 'currency'
>;

/**
 * The refund of a cancellation in one sentence, with the API's own numbers:
 * "You get $107.12 back (50%) — 12 days before departure." It is text because a
 * `ConfirmDialog` takes text; the amount is formatted as `Price` does it.
 */
export function cancellationQuote(
  preview: CancellationPreview,
  event: CancellationEvent,
): string {
  const { refundAmount, refundPercent, daysRemaining, currency } = preview;
  const when =
    daysRemaining === 0
      ? `less than 1 day before ${event}`
      : `${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} before ${event}`;
  return refundAmount === 0
    ? `No refund: you get nothing back — ${when}.`
    : `You get ${formatMoney(refundAmount, currency)} back (${refundPercent}%) — ${when}.`;
}

const REFUND_EXPLANATIONS: Record<Schemas['RefundStatus'], string> = {
  pending:
    'Your refund is being processed. It goes back to the card you paid with.',
  refunded: 'Your refund was sent to the card you paid with.',
  failed: 'Your refund did not go through. Our team will contact you.',
};

/** What a refund's status means for the traveller (PAY-03). */
export function refundExplanation(status: Schemas['RefundStatus']): string {
  return REFUND_EXPLANATIONS[status];
}

/**
 * The name of the e-ticket file (FLT-23): the one in `Content-Disposition`.
 * The API's CORS setup does not expose that header, so the browser hides it;
 * then the same name is built from the reference.
 */
export function eTicketFileName(
  contentDisposition: string | null | undefined,
  reference: string,
): string {
  return (
    /filename="([^"]+)"/.exec(contentDisposition ?? '')?.[1] ??
    `e-ticket-${reference}.pdf`
  );
}
