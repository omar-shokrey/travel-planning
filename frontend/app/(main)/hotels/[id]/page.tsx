import { Star } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { SaveFavourite } from '@/components/save-favourite';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { CITIES } from '@/lib/api/mocks/cities';
import { countryName } from '@/lib/api/mocks/countries';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { getUser } from '@/lib/auth/server';
import { describeCancellationTiers } from '@/lib/cancellation-tiers';
import { canSaveFavourites, loadSavedState } from '@/lib/favourites';
import { formatLocalTime } from '@/lib/format-date';
import {
  hasStayDates,
  hotelDetailsHref,
  hotelSearchBackHref,
  readHotelDetailsQuery,
} from '@/lib/hotel-details';
import { loadOwnReviewIds } from './_components/load-own-review-ids';
import { PhotoGallery } from './_components/photo-gallery';
import { ReviewList } from './_components/review-list';
import { RoomPicker } from './_components/room-picker';
import { StayForm } from './_components/stay-form';

type Hotel = Schemas['HotelDetailsResponseDto'];
type Room = Schemas['AvailableRoomResponseDto'];
type Review = Schemas['HotelReviewResponseDto'];
type Api = Awaited<ReturnType<typeof apiServer>>;

/** The fields of the stay form, which shows their errors itself. */
const STAY_FIELDS = ['checkIn', 'checkOut'];

/** The hotel, or "Page not found" for an unknown, deactivated or malformed id. */
async function loadHotel(api: Api, id: string): Promise<Hotel> {
  try {
    const { data } = await api.get<Hotel>(`/hotels/${encodeURIComponent(id)}`);
    return data;
  } catch (error) {
    const { status } = toApiError(error);
    // 400 is an id that is not an id: for a visitor it is a page that does not exist.
    if (status === 404 || status === 400) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/hotels/[id]'>): Promise<Metadata> {
  const { id } = await params;
  try {
    const { data } = await (
      await apiServer()
    ).get<Hotel>(`/hotels/${encodeURIComponent(id)}`);
    return { title: data.name };
  } catch (error) {
    const { status } = toApiError(error);
    return {
      title: status === 404 || status === 400 ? 'Page not found' : 'Hotel',
    };
  }
}

/**
 * HTL-02 (profile, policies, rooms with dates), HTL-15 (choose the free rooms),
 * HTL-24 (rating and reviews), GEN-09 (report a review) and BON-02 (save the
 * hotel). Public: guests see everything.
 */
export default async function HotelDetailsPage({
  params,
  searchParams,
}: PageProps<'/hotels/[id]'>) {
  const { id } = await params;
  const { stay, roomsPage, reviewPage } = readHotelDetailsQuery(
    await searchParams,
  );
  const [api, user] = await Promise.all([apiServer(), getUser()]);
  const hotel = await loadHotel(api, id);

  // The free rooms, in pages of 10 (HTL-15). A wrong date is shown in the form.
  let rooms: Paginated<Room> | null = null;
  let roomsFailure: ApiError | null = null;
  if (hasStayDates(stay)) {
    try {
      ({ data: rooms } = await api.get<Paginated<Room>>(
        `/hotels/${encodeURIComponent(hotel.id)}/rooms/available`,
        {
          params: {
            checkIn: stay.checkIn,
            checkOut: stay.checkOut,
            ...(roomsPage > 1 && { page: roomsPage }),
          },
        },
      ));
    } catch (error) {
      roomsFailure = toApiError(error);
      if (roomsFailure.status !== 400) throw roomsFailure;
    }
  }

  // The reviews are an extra: the hotel shows without them.
  let reviews: Paginated<Review> | null = null;
  try {
    ({ data: reviews } = await api.get<Paginated<Review>>(
      `/hotels/${encodeURIComponent(hotel.id)}/reviews`,
      { params: reviewPage > 1 ? { page: reviewPage } : {} },
    ));
  } catch {
    reviews = null;
  }
  const [ownReviewIds, savedState] = await Promise.all([
    loadOwnReviewIds(api, user, hotel.id, reviews?.items ?? []),
    loadSavedState(api, user, 'hotel', hotel.id),
  ]);

  const stayErrors = roomsFailure?.fieldErrors ?? {};
  const otherStayErrors = Object.entries(stayErrors)
    .filter(([field]) => !STAY_FIELDS.includes(field))
    .map(([, message]) => message);
  const city = CITIES.find(({ id: cityId }) => cityId === hotel.cityId);
  const place = [city?.name ?? hotel.cityId, countryName(hotel.countryCode)]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <PhotoGallery hotelName={hotel.name} photos={hotel.photos} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <header className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-4">
              <h1 className="min-w-0 text-page-title break-words">
                {hotel.name}
              </h1>
              {canSaveFavourites(user) && (
                <SaveFavourite
                  {...savedState}
                  targetType="hotel"
                  targetId={hotel.id}
                  itemName={hotel.name}
                  path={hotelDetailsHref(hotel.id, stay, {
                    roomsPage,
                    reviewPage,
                  })}
                  signedIn={user !== null}
                />
              )}
            </div>
            <p className="text-text-2">
              {hotel.starClass}-star hotel · {place}
            </p>
            <p className="text-small text-text-2">{hotel.addressLine}</p>
            <p className="flex items-center gap-1">
              <Star
                className="size-4 fill-champagne text-champagne"
                aria-hidden
              />
              {hotel.ratingCount > 0 ? (
                <span>
                  <span className="font-semibold">
                    {hotel.averageRating.toFixed(1)}
                  </span>{' '}
                  out of 5 ·{' '}
                  {hotel.ratingCount === 1
                    ? '1 rating'
                    : `${hotel.ratingCount} ratings`}
                </span>
              ) : (
                <span className="text-text-2">No ratings yet</span>
              )}
            </p>
          </header>

          <Section id="about" title="About the hotel">
            <p className="whitespace-pre-line">{hotel.description}</p>
            {hotel.amenities.length > 0 ? (
              <ul
                aria-label="Amenities"
                className="flex flex-wrap gap-2 text-small"
              >
                {hotel.amenities.map((amenity) => (
                  <li
                    key={amenity}
                    className="rounded-chip bg-surface-hover px-3 py-1"
                  >
                    {amenity}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-text-2">No amenities listed.</p>
            )}
          </Section>

          <Section id="policies" title="Policies">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-small text-text-2">Check-in from</dt>
                <dd className="font-semibold">
                  {hotel.policy
                    ? formatLocalTime(`2000-01-01T${hotel.policy.checkInTime}`)
                    : 'Not set by the hotel'}
                </dd>
              </div>
              <div>
                <dt className="text-small text-text-2">Check-out by</dt>
                <dd className="font-semibold">
                  {hotel.policy
                    ? formatLocalTime(`2000-01-01T${hotel.policy.checkOutTime}`)
                    : 'Not set by the hotel'}
                </dd>
              </div>
            </dl>
            <div className="flex flex-col gap-1">
              <h3 className="text-card-title">Cancellation</h3>
              <ul className="list-disc pl-5">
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
          </Section>

          <Section id="rooms" title="Rooms for your dates">
            {!hasStayDates(stay) ? (
              <EmptyState
                title="Choose your dates"
                description="Add the check-in and check-out dates to see the rooms free for your whole stay."
              />
            ) : roomsFailure ? (
              <Notice tone="danger">
                {otherStayErrors.length > 0
                  ? otherStayErrors.join(' ')
                  : Object.keys(stayErrors).length > 0
                    ? 'Correct the dates of your stay.'
                    : roomsFailure.message}
              </Notice>
            ) : rooms && rooms.items.length === 0 ? (
              <EmptyState
                title="No rooms free for these dates"
                description="Every room is taken for at least one night of this stay. Try other dates or another hotel."
                action={
                  <LinkButton
                    href={hotelSearchBackHref(stay, hotel.cityId)}
                    variant="secondary"
                  >
                    Back to search
                  </LinkButton>
                }
              />
            ) : (
              rooms && (
                <>
                  <p className="text-text-2" role="status">
                    {rooms.meta.total === 1
                      ? '1 room is free for your whole stay.'
                      : `${rooms.meta.total} rooms are free for your whole stay.`}{' '}
                    A room is held for you only when you book it.
                  </p>
                  <RoomPicker
                    key={`${stay.checkIn}-${stay.checkOut}-${rooms.meta.page}`}
                    hotelId={hotel.id}
                    stay={stay}
                    rooms={rooms.items}
                  />
                  <Pagination
                    page={rooms.meta.page}
                    totalPages={rooms.meta.totalPages}
                    hrefFor={(page) =>
                      `${hotelDetailsHref(hotel.id, stay, { roomsPage: page, reviewPage })}#rooms`
                    }
                  />
                </>
              )
            )}
          </Section>

          <Section id="reviews" title="Reviews">
            {!reviews ? (
              <Notice tone="danger">
                The reviews could not be loaded. Try again later.
              </Notice>
            ) : reviews.items.length === 0 ? (
              <p className="text-text-2">
                {reviews.meta.total === 0
                  ? 'No reviews yet.'
                  : 'No reviews on this page.'}
              </p>
            ) : (
              <>
                <p className="text-small text-text-2">Newest first.</p>
                <ReviewList
                  reviews={reviews.items}
                  ownIds={ownReviewIds}
                  path={`${hotelDetailsHref(hotel.id, stay, { roomsPage, reviewPage })}#reviews`}
                  signedIn={user !== null}
                />
                <Pagination
                  page={reviews.meta.page}
                  totalPages={reviews.meta.totalPages}
                  hrefFor={(page) =>
                    `${hotelDetailsHref(hotel.id, stay, { roomsPage, reviewPage: page })}#reviews`
                  }
                />
              </>
            )}
          </Section>
        </div>

        <aside className="lg:sticky lg:top-8">
          <Card className="flex flex-col gap-4">
            <h2 className="text-section">Your stay</h2>
            <StayForm hotelId={hotel.id} stay={stay} errors={stayErrors} />
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-8 flex-col gap-4"
    >
      <h2 id={`${id}-title`} className="text-section">
        {title}
      </h2>
      {children}
    </section>
  );
}
