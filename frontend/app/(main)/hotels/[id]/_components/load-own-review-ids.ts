import type { AxiosInstance } from 'axios';
import type { Paginated, Schemas, User } from '@/lib/api/types';

type Review = Schemas['HotelReviewResponseDto'];
type Reservation = Schemas['HotelReservationListItemDto'];

/** The largest page the API serves (MAX_PAGE_SIZE). */
const PAGE_SIZE = 50;

/**
 * The ids of the reviews of this page that the user wrote (GEN-09: nobody
 * reports their own). A public review has only its author's name, never an id,
 * and two people can share a name. So when a name matches, the user's own
 * completed stays at the hotel tell which reviews are theirs. Without a match
 * nothing is asked.
 *
 * An extra: if the stays cannot be read, no review counts as their own, and
 * the API still refuses the report.
 */
export async function loadOwnReviewIds(
  api: AxiosInstance,
  user: User | null,
  hotelId: string,
  reviews: Review[],
): Promise<Set<string>> {
  // Only a registered user has reservations, and so reviews.
  if (
    user?.role !== 'user' ||
    !reviews.some(({ authorName }) => authorName === user.name)
  )
    return new Set();

  try {
    const stays: Reservation[] = [];
    for (let page = 1; ; page += 1) {
      const { data } = await api.get<Paginated<Reservation>>(
        '/hotel-bookings',
        { params: { group: 'past', page, limit: PAGE_SIZE } },
      );
      stays.push(
        ...data.items.filter(
          ({ hotel, status }) => hotel.id === hotelId && status === 'completed',
        ),
      );
      if (page >= data.meta.totalPages) break;
    }
    const details = await Promise.all(
      stays.map(({ id }) =>
        api.get<Schemas['HotelReservationDetailsDto']>(`/hotel-bookings/${id}`),
      ),
    );
    return new Set(
      details.flatMap(({ data }) => (data.review ? [data.review.id] : [])),
    );
  } catch {
    return new Set();
  }
}
