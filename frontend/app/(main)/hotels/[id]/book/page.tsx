import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requestPath, requireRole } from '@/lib/auth/server';
import { describeCancellationTiers } from '@/lib/cancellation-tiers';
import { formatDate, formatLocalTime } from '@/lib/format-date';
import { readHotelBookingQuery } from '@/lib/hotel-booking';
import { hotelBookingHref, hotelDetailsHref } from '@/lib/hotel-details';
import { BookingForm } from './_components/booking-form';

type Hotel = Schemas['HotelDetailsResponseDto'];

const OBJECT_ID = /^[0-9a-f]{24}$/i;

/**
 * The hotel with the rooms free for the stay, or `null` for an unknown or
 * deactivated hotel. A wrong date is an `ApiError` the page shows. The title
 * and the page share one call.
 */
const getHotel = cache(
  async (
    id: string,
    checkIn: string,
    checkOut: string,
  ): Promise<Hotel | ApiError | null> => {
    if (!OBJECT_ID.test(id)) return null;
    const api = await apiServer();
    try {
      const { data } = await api.get<Hotel>(
        `/hotels/${encodeURIComponent(id)}`,
        { params: { checkIn, checkOut } },
      );
      return data;
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 404) return null;
      if (apiError.status === 400) return apiError;
      throw error;
    }
  },
);

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<'/hotels/[id]/book'>): Promise<Metadata> {
  const { checkIn, checkOut } = readHotelBookingQuery(await searchParams);
  const hotel = await getHotel((await params).id, checkIn, checkOut).catch(
    () => undefined,
  );
  if (hotel === null) return { title: 'Page not found' };
  return {
    title:
      hotel && !(hotel instanceof Error) ? `Book ${hotel.name}` : 'Book rooms',
  };
}

/**
 * HTL-16 and HTL-18: the guests of each chosen room, the total, then one hold
 * of every room. Private: the address keeps its dates and rooms, so a guest
 * comes back to it after the login (ACC-10). Which rooms are free changes all
 * the time, so it is rendered for each request.
 */
export default async function HotelBookingPage({
  params,
  searchParams,
}: PageProps<'/hotels/[id]/book'>) {
  const { id } = await params;
  const query = readHotelBookingQuery(await searchParams);
  // Only a traveller account can book (the API refuses staff accounts).
  await requireRole(
    'user',
    await requestPath(hotelBookingHref(id, query, query.roomIds)),
  );

  const stay = { checkIn: query.checkIn, checkOut: query.checkOut };
  const backHref = hotelDetailsHref(id, { ...stay, guests: '', rooms: '' });
  const hotel =
    query.checkIn && query.checkOut
      ? await getHotel(id, query.checkIn, query.checkOut)
      : OBJECT_ID.test(id)
        ? undefined
        : null;
  if (hotel === null) notFound();

  const chosen =
    hotel && !(hotel instanceof Error)
      ? (hotel.availableRooms ?? []).filter((room) =>
          query.roomIds.includes(room.id),
        )
      : [];
  // Keep the order in which the rooms were chosen.
  chosen.sort(
    (a, b) => query.roomIds.indexOf(a.id) - query.roomIds.indexOf(b.id),
  );
  const gone = query.roomIds.length - chosen.length;

  const problem = !hotel
    ? 'Choose the dates of your stay on the hotel page first.'
    : hotel instanceof Error
      ? (Object.values(hotel.fieldErrors)[0] ?? hotel.message)
      : query.roomIds.length === 0
        ? 'Choose at least one room on the hotel page first.'
        : chosen.length === 0
          ? 'The rooms you chose are no longer free for these dates.'
          : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-gutter py-8">
      <LinkButton href={backHref} variant="ghost" className="-ml-6 self-start">
        <ArrowLeft className="size-4" aria-hidden />
        Back to the hotel
      </LinkButton>
      <h1 className="text-page-title">Book your stay</h1>

      {problem || !hotel || hotel instanceof Error ? (
        <EmptyState
          title="This booking cannot go on"
          description={problem ?? ''}
          action={
            <LinkButton href={backHref} variant="secondary">
              Choose rooms on the hotel page
            </LinkButton>
          }
        />
      ) : (
        <>
          <Card className="flex flex-col gap-3">
            <h2 className="text-section">{hotel.name}</h2>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-small text-text-2">Check-in</dt>
                <dd className="font-semibold">
                  <time dateTime={query.checkIn}>
                    {formatDate(query.checkIn)}
                  </time>
                  {hotel.policy &&
                    `, from ${formatLocalTime(`2000-01-01T${hotel.policy.checkInTime}`)}`}
                </dd>
              </div>
              <div>
                <dt className="text-small text-text-2">Check-out</dt>
                <dd className="font-semibold">
                  <time dateTime={query.checkOut}>
                    {formatDate(query.checkOut)}
                  </time>
                  {hotel.policy &&
                    `, by ${formatLocalTime(`2000-01-01T${hotel.policy.checkOutTime}`)}`}
                </dd>
              </div>
              <div>
                <dt className="text-small text-text-2">Length of stay</dt>
                <dd className="font-semibold">
                  {chosen[0].nights === 1
                    ? '1 night'
                    : `${chosen[0].nights} nights`}
                </dd>
              </div>
            </dl>
            <div className="flex flex-col gap-1">
              <h3 className="font-semibold">Cancellation</h3>
              <ul className="list-disc pl-5 text-small">
                {describeCancellationTiers(
                  hotel.policy?.cancellationTiers ?? [],
                  'check-in',
                ).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="text-small text-text-2">
                Times are local to the hotel.
              </p>
            </div>
          </Card>

          {gone > 0 && (
            <div className="flex flex-col items-start gap-3">
              <Notice tone="danger">
                {gone === 1
                  ? 'One of the rooms you chose is no longer free for these dates.'
                  : `${gone} of the rooms you chose are no longer free for these dates.`}{' '}
                You can book the others, or choose again.
              </Notice>
              <LinkButton href={backHref} variant="secondary">
                Choose rooms again
              </LinkButton>
            </div>
          )}

          <BookingForm
            hotelId={hotel.id}
            stay={stay}
            rooms={chosen}
            backHref={backHref}
          />
        </>
      )}
    </div>
  );
}
