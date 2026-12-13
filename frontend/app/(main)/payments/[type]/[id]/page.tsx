import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LinkButton } from '@/components/ui/link-button';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import { requireUser } from '@/lib/auth/server';
import {
  bookingApiPath,
  holdIsOver,
  type PaymentKind,
  paymentKind,
  paymentPageHref,
  policiesApiPath,
  searchHref,
} from '@/lib/payment';
import { HELD_THING } from './_components/hold-ended';
import { Confirmation } from './_components/confirmation';
import {
  FlightSummary,
  flightTitle,
  HotelSummary,
  segmentLabel,
} from './_components/booking-summary';
import type {
  BookingPolicies,
  FlightBooking,
  HotelReservation,
} from './_components/booking-types';
import { PaymentFlow } from './_components/payment-flow';
import { PaymentStatusMessage } from './_components/payment-status-message';
import { PoliciesPanel } from './_components/policies-panel';

export const metadata: Metadata = { title: 'Payment' };

/** What the page needs of a flight booking or a hotel reservation. */
type Booking =
  | { kind: 'flight'; data: FlightBooking }
  | { kind: 'hotel'; data: HotelReservation };

/**
 * A booking, or `null` for an unknown or malformed id and for a booking of
 * someone else (the API answers 404).
 */
async function getBooking(
  kind: PaymentKind,
  id: string,
): Promise<Booking | null> {
  const api = await apiServer();
  try {
    if (kind === 'flight') {
      const { data } = await api.get<FlightBooking>(bookingApiPath(kind, id));
      return { kind, data };
    }
    const { data } = await api.get<HotelReservation>(bookingApiPath(kind, id));
    return { kind, data };
  } catch (error) {
    const { status } = toApiError(error);
    if (status === 404 || status === 400) return null;
    throw error;
  }
}

async function getPolicies(
  kind: PaymentKind,
  id: string,
): Promise<BookingPolicies> {
  const api = await apiServer();
  const { data } = await api.get<BookingPolicies>(policiesApiPath(kind, id));
  return data;
}

function summaryOf(booking: Booking) {
  return booking.kind === 'flight' ? (
    <FlightSummary booking={booking.data} />
  ) : (
    <HotelSummary reservation={booking.data} />
  );
}

/** PAY-02: what each flight is called in the policies, by its id. */
function flightTitles(booking: Booking): Map<string, string> {
  if (booking.kind !== 'flight') return new Map();
  const { segments, flights } = booking.data;
  return new Map(
    flights.flatMap((flight, index) =>
      flight
        ? [
            [
              flight.id,
              `${segmentLabel(index, segments.length)}: ${flightTitle(flight)}`,
            ] as const,
          ]
        : [],
    ),
  );
}

/**
 * PAY-01, PAY-02, FLT-23 and HTL-17: the payment of a held booking, and the
 * confirmation once it is paid. Private and different for each visitor, so it
 * is rendered for each request and never cached. The policies, the summary
 * and the confirmation are made here; the checkbox, the card and the waiting
 * for the webhook are Client Components inside `PaymentFlow`.
 */
export default async function PaymentPage({
  params,
}: PageProps<'/payments/[type]/[id]'>) {
  const { type, id } = await params;
  const kind = paymentKind(type);
  if (!kind) notFound();
  await requireUser(paymentPageHref(kind, id));

  const booking = await getBooking(kind, id);
  if (!booking) notFound();
  const { status, reference, total, currency } = booking.data;

  if (status === 'confirmed' || status === 'completed') {
    if (reference) {
      return (
        <Confirmation
          kind={kind}
          bookingId={id}
          reference={reference}
          total={total}
          currency={currency}
          summary={summaryOf(booking)}
        />
      );
    }
  }

  if (status === 'cancelled') {
    return (
      <PaymentStatusMessage
        title="This booking was cancelled"
        description="It can no longer be paid. Your trips show what happened to it."
        actions={<LinkButton href="/trips">All trips</LinkButton>}
      />
    );
  }

  const policies = await getPolicies(kind, id);
  const holdEnded =
    status === 'expired' ||
    (status === 'pending_payment' && holdIsOver(policies.holdExpiresAt));
  if (holdEnded) {
    return (
      <PaymentStatusMessage
        title="Your hold has ended"
        description={`The ${HELD_THING[kind]} were released, so this booking can no longer be paid. Search again to book it.`}
        actions={
          <LinkButton href={searchHref(kind)}>
            {kind === 'flight' ? 'Search flights' : 'Search hotels'}
          </LinkButton>
        }
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-gutter py-8">
      <h1 className="text-page-title">
        {kind === 'flight' ? 'Pay for your flight' : 'Pay for your stay'}
      </h1>
      <PaymentFlow
        kind={kind}
        bookingId={id}
        holdExpiresAt={policies.holdExpiresAt ?? ''}
        policyAcceptedAt={policies.policyAcceptedAt}
        total={total}
        currency={currency}
        // Confirmed, but the reference is not there yet: only wait for it.
        alreadyPaid={status === 'confirmed' || status === 'completed'}
        summary={summaryOf(booking)}
        policies={
          <PoliciesPanel
            policies={policies}
            flightTitles={flightTitles(booking)}
          />
        }
      />
    </div>
  );
}
