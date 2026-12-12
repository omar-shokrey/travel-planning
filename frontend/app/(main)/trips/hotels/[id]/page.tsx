import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Card } from '@/components/ui/card';
import { Price } from '@/components/ui/price';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireUser } from '@/lib/auth/server';
import { canCancelHotel, hotelBookingPageHref } from '@/lib/booking-details';
import { describeCancellationTiers } from '@/lib/cancellation-tiers';
import { describeCounts } from '@/lib/flight-booking';
import { formatDate } from '@/lib/format-date';
import { BookingHeader } from '../../_components/booking-header';
import { CancelBooking } from '../../_components/cancel-booking';
import { Fact } from '../../_components/fact';
import { RefundPanel } from '../../_components/refund-panel';
import { StayReview } from './_components/stay-review';

type Reservation = Schemas['HotelReservationDetailsDto'];

/**
 * The reservation, or `null` for an unknown or malformed id and for one of
 * someone else (the API answers 404). The title and the page share one call.
 */
const getReservation = cache(
  async (id: string): Promise<Reservation | null> => {
    const api = await apiServer();
    try {
      const { data } = await api.get<Reservation>(
        `/hotel-bookings/${encodeURIComponent(id)}`,
      );
      return data;
    } catch (error) {
      const { status } = toApiError(error);
      if (status === 404 || status === 400) return null;
      throw error;
    }
  },
);

export async function generateMetadata({
  params,
}: PageProps<'/trips/hotels/[id]'>): Promise<Metadata> {
  // A failed call is shown by the page, which makes the same one.
  const reservation = await getReservation((await params).id).catch(
    () => undefined,
  );
  if (reservation === null) return { title: 'Page not found' };
  return {
    title: reservation?.reference
      ? `Hotel stay ${reservation.reference}`
      : 'Hotel stay',
  };
}

/** "2 adults, 1 child (age 7)": the guests of one room. */
function roomGuests(room: Schemas['BookedRoomResponseDto']): string {
  const { adults, childAges } = room;
  const guests = describeCounts({
    adults,
    children: childAges.length,
    infants: 0,
  });
  if (childAges.length === 0) return guests;
  return `${guests} (${childAges.length === 1 ? 'age' : 'ages'} ${childAges.join(', ')})`;
}

/**
 * HTL-20: one hotel reservation, with its cancellation (HTL-21), its refund
 * (PAY-03) and the review of a completed stay (HTL-23). Private and different
 * for each visitor, so it is rendered for each request and never cached.
 */
export default async function HotelBookingPage({
  params,
}: PageProps<'/trips/hotels/[id]'>) {
  const { id } = await params;
  await requireUser(hotelBookingPageHref(id));
  const reservation = await getReservation(id);
  if (!reservation) notFound();

  const { hotel, guests, currency, refund, status } = reservation;
  const cancelled = status === 'cancelled';
  const canCancel = canCancelHotel(reservation);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-gutter py-8">
      <BookingHeader
        title="Hotel stay"
        reference={reservation.reference}
        status={status}
        total={reservation.total}
        currency={currency}
      />

      {(cancelled || refund) && (
        <RefundPanel
          refund={refund}
          cancelled={cancelled && 'This reservation was cancelled.'}
          noRefund="There is no refund for this reservation."
        />
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="stay" className="flex flex-col gap-4">
            <h2 id="stay" className="text-section">
              {hotel.name ? (
                <Link
                  href={`/hotels/${encodeURIComponent(hotel.id)}`}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {hotel.name}
                </Link>
              ) : (
                'This hotel no longer exists'
              )}
            </h2>
            <Card>
              <dl className="grid gap-4 sm:grid-cols-2">
                <Fact label="Check-in">
                  {formatDate(reservation.checkIn)}
                  {reservation.checkInTime &&
                    `, from ${reservation.checkInTime}`}
                </Fact>
                <Fact label="Check-out">
                  {formatDate(reservation.checkOut)}
                  {reservation.checkOutTime &&
                    `, by ${reservation.checkOutTime}`}
                </Fact>
                <Fact label="Length of stay">
                  {reservation.nights}{' '}
                  {reservation.nights === 1 ? 'night' : 'nights'}
                </Fact>
                <Fact label="Guests">
                  {describeCounts({ ...guests, infants: 0 })}
                </Fact>
              </dl>
            </Card>
          </section>

          {status === 'completed' && (
            <StayReview
              bookingId={reservation.id}
              review={reservation.review}
            />
          )}

          <section aria-labelledby="rooms" className="flex flex-col gap-4">
            <h2 id="rooms" className="text-section">
              {reservation.rooms.length === 1 ? 'Room' : 'Rooms'}
            </h2>
            <Card>
              <ul className="flex flex-col divide-y divide-border-soft">
                {reservation.rooms.map((room) => (
                  <li
                    key={room.roomId}
                    className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <h3 className="text-card-title break-words">
                        {room.roomLabel}
                      </h3>
                      <p className="text-text-2">{roomGuests(room)}</p>
                    </div>
                    <div className="flex flex-col gap-1 sm:items-end">
                      <Price amount={room.subtotal} currency={currency} />
                      <Price
                        amount={room.pricePerNight}
                        currency={currency}
                        per="per night"
                        className="text-small"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        </div>

        <aside className="min-w-0">
          <Card className="flex flex-col gap-4">
            <h2 className="text-section">Cancellation policy</h2>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {describeCancellationTiers(
                reservation.cancellationTiers,
                'check-in',
              ).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {canCancel && (
              <CancelBooking kind="hotel" bookingId={reservation.id} />
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
