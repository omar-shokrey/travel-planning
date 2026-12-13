import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Card } from '@/components/ui/card';
import { LocalMoment } from '@/components/ui/local-moment';
import { Notice } from '@/components/ui/notice';
import { Price } from '@/components/ui/price';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireUser } from '@/lib/auth/server';
import { canCancelFlight, flightBookingPageHref } from '@/lib/booking-details';
import { PASSENGER_TYPE_LABELS } from '@/lib/flight-booking';
import { BookingHeader } from '../../_components/booking-header';
import { CancelBooking } from '../../_components/cancel-booking';
import { DownloadETicket } from '../../_components/download-e-ticket';
import { RefundPanel } from '../../_components/refund-panel';
import { BookedFlight } from './_components/booked-flight';

type Booking = Omit<Schemas['FlightBookingDetailsResponseDto'], 'flights'> & {
  // Swagger says it in words only: `null` for a flight that no longer exists.
  flights: (Schemas['FlightResponseDto'] | null)[];
};

/**
 * The booking, or `null` for an unknown or malformed id and for a booking of
 * someone else (the API answers 404). The title and the page share one call.
 */
const getBooking = cache(async (id: string): Promise<Booking | null> => {
  const api = await apiServer();
  try {
    const { data } = await api.get<Booking>(
      `/flight-bookings/${encodeURIComponent(id)}`,
    );
    return data;
  } catch (error) {
    const { status } = toApiError(error);
    if (status === 404 || status === 400) return null;
    throw error;
  }
});

/**
 * The airlines' names by id: the booking has only their ids. The page works
 * without a name, so a failed call is not an error.
 */
async function getAirlineNames(
  flights: Booking['flights'],
): Promise<Map<string, string>> {
  const api = await apiServer();
  const ids = new Set(flights.flatMap((flight) => flight?.airlineId ?? []));
  const names = await Promise.all(
    [...ids].map(async (id): Promise<[string, string][]> => {
      try {
        const { data } = await api.get<Schemas['AirlineResponseDto']>(
          `/airlines/${encodeURIComponent(id)}`,
        );
        return [[id, data.name]];
      } catch {
        return [];
      }
    }),
  );
  return new Map(names.flat());
}

export async function generateMetadata({
  params,
}: PageProps<'/trips/flights/[id]'>): Promise<Metadata> {
  // A failed call is shown by the page, which makes the same one.
  const booking = await getBooking((await params).id).catch(() => undefined);
  if (booking === null) return { title: 'Page not found' };
  return {
    title: booking?.reference
      ? `Flight booking ${booking.reference}`
      : 'Flight booking',
  };
}

/** "2 extra bags, 40 kg in all", or that there are none. */
function bagsText(bags: Schemas['ExtraBagsResponseDto'] | null): string {
  return bags
    ? `${bags.bags} extra ${bags.bags === 1 ? 'bag' : 'bags'}, ${bags.weightKg} kg in all`
    : 'no extra bags';
}

/**
 * FLT-25: one flight booking, with its e-ticket (FLT-23), its cancellation
 * (FLT-26) and its refund (PAY-03). Private and different for each visitor, so
 * it is rendered for each request and never cached.
 */
export default async function FlightBookingPage({
  params,
}: PageProps<'/trips/flights/[id]'>) {
  const { id } = await params;
  await requireUser(flightBookingPageHref(id));
  const booking = await getBooking(id);
  if (!booking) notFound();

  const airlines = await getAirlineNames(booking.flights);
  const { reference, currency, refund } = booking;
  const roundTrip = booking.segments.length > 1;
  const cancelled = booking.status === 'cancelled';
  const hasTicket = booking.status === 'confirmed' && reference;
  const canCancel = canCancelFlight(booking);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-gutter py-8">
      <BookingHeader
        title="Flight booking"
        reference={reference}
        status={booking.status}
        total={booking.total}
        currency={currency}
      />

      {booking.pendingChange && (
        <Notice>
          A flight change of this booking is waiting for its payment. Until it
          is paid, the flights below stay booked.
        </Notice>
      )}

      {(cancelled || refund) && (
        <RefundPanel
          refund={refund}
          cancelled={
            cancelled && (
              <>
                Cancelled
                {booking.cancelledBy === 'user' && ' by you'}
                {booking.cancelledBy === 'provider' && ' by the airline'}
                {booking.cancelledAt && (
                  <>
                    {' '}
                    on <LocalMoment value={booking.cancelledAt} />
                  </>
                )}
                .
              </>
            )
          }
          noRefund={
            booking.refundPercent === 0
              ? "No refund: the airline's policy gave nothing back when it was cancelled."
              : 'There is no refund to show for this booking yet.'
          }
        />
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="flights" className="flex flex-col gap-4">
            <h2 id="flights" className="text-section">
              {roundTrip ? 'Flights' : 'Flight'}
            </h2>
            {booking.segments.map((segment, index) => {
              const flight = booking.flights[index] ?? null;
              const seats = booking.seats.find(
                ({ segmentIndex }) => segmentIndex === index,
              );
              return (
                <BookedFlight
                  key={index}
                  label={
                    roundTrip
                      ? index === 0
                        ? 'Outbound'
                        : 'Return'
                      : 'One way'
                  }
                  segment={segment}
                  flight={flight}
                  airline={flight ? airlines.get(flight.airlineId) : undefined}
                  chosenSeats={(seats?.passengers ?? []).flatMap(
                    ({ seatNumber }) => seatNumber ?? [],
                  )}
                />
              );
            })}
            <p className="text-small text-text-2">
              Times are local to each airport.
            </p>
          </section>

          <section aria-labelledby="passengers" className="flex flex-col gap-4">
            <h2 id="passengers" className="text-section">
              Passengers
            </h2>
            <Card>
              <ul className="flex flex-col divide-y divide-border-soft">
                {booking.passengers.map((passenger, index) => (
                  <li
                    key={index}
                    className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0"
                  >
                    <p className="font-semibold break-words">
                      {passenger.fullName}
                      <span className="font-normal text-text-2">
                        {' '}
                        · {PASSENGER_TYPE_LABELS[passenger.type]}
                      </span>
                    </p>
                    <p className="text-text-2">
                      {roundTrip
                        ? `Outbound: ${bagsText(passenger.extraBags)}. Return: ${bagsText(passenger.returnExtraBags)}.`
                        : `Baggage: ${bagsText(passenger.extraBags)}.`}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        </div>

        <aside className="min-w-0">
          <Card className="flex flex-col gap-4">
            <h2 className="text-section">Price</h2>
            <dl className="flex flex-col gap-3">
              <PriceRow
                label="Fares"
                amount={booking.fareTotal}
                currency={currency}
              />
              <PriceRow
                label="Extra bags"
                amount={booking.baggageTotal}
                currency={currency}
              />
              <div className="border-t border-border-soft pt-3">
                <PriceRow
                  label="Total"
                  amount={booking.total}
                  currency={currency}
                />
              </div>
            </dl>
            {hasTicket && (
              <DownloadETicket bookingId={booking.id} reference={reference} />
            )}
            {canCancel && (
              <CancelBooking kind="flight" bookingId={booking.id} />
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

function PriceRow({
  label,
  amount,
  currency,
}: {
  label: string;
  amount: number;
  currency: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd>
        <Price amount={amount} currency={currency} />
      </dd>
    </div>
  );
}
