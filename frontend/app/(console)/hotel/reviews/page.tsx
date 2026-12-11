import { Star } from 'lucide-react';
import type { Metadata } from 'next';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { formatDate } from '@/lib/format-date';
import { ReplyForm } from './_components/reply-form';

export const metadata: Metadata = { title: 'Reviews' };

type Hotel = Schemas['HotelDetailsResponseDto'];
type Review = Schemas['HotelReviewResponseDto'];

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function plural(count: number, single: string, many: string): string {
  return `${count} ${count === 1 ? single : many}`;
}

/** HTL-24 (the reviews, newest first) and HTL-26 (one reply per review). */
export default async function HotelReviewsPage({
  searchParams,
}: PageProps<'/hotel/reviews'>) {
  const user = await requireRole('hotel_moderator', '/hotel/reviews');
  const hotelId =
    user.assignment?.providerType === 'hotel'
      ? user.assignment.providerId
      : null;

  if (!hotelId) {
    return (
      <>
        <h1 className="text-page-title">Reviews</h1>
        <EmptyState
          title="No hotel assigned yet"
          description="An administrator must assign a hotel to your account. Then its reviews appear here."
        />
      </>
    );
  }

  const pageNumber = Number(one((await searchParams).page));
  const page =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const api = await apiServer();
  const path = `/hotels/${encodeURIComponent(hotelId)}`;
  let hotel: Hotel;
  let reviews: Paginated<Review>;
  try {
    [{ data: hotel }, { data: reviews }] = await Promise.all([
      api.get<Hotel>(path),
      api.get<Paginated<Review>>(`${path}/reviews`, { params: { page } }),
    ]);
  } catch (error) {
    // Both routes answer 404 for a hotel an administrator deactivated.
    if (toApiError(error).status !== 404) throw error;
    return (
      <>
        <h1 className="text-page-title">Reviews</h1>
        <EmptyState
          title="Your hotel is not available"
          description="It was deactivated or removed, so its reviews cannot be shown. Ask an administrator."
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">Reviews</h1>
        <p className="flex items-center gap-1 text-text-2">
          <Star className="size-4 fill-champagne text-champagne" aria-hidden />
          {hotel.ratingCount > 0 ? (
            <span>
              <span className="font-semibold text-text">
                {hotel.averageRating.toFixed(1)} out of 5
              </span>{' '}
              from {plural(hotel.ratingCount, 'rating', 'ratings')}
            </span>
          ) : (
            <span>No ratings yet</span>
          )}
        </p>
      </div>

      {reviews.items.length === 0 ? (
        <EmptyState
          title="No reviews yet"
          description="Guests can review their stay after check-out. Their reviews appear here, newest first."
        />
      ) : (
        <ul className="flex max-w-3xl flex-col gap-4">
          {reviews.items.map((review) => (
            <li key={review.id}>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-card-title">
                    {review.rating} out of 5
                    <span className="font-normal text-text-2">
                      {' '}
                      · {review.authorName}
                    </span>
                  </h2>
                  <p className="text-small text-text-2">
                    <time dateTime={review.createdAt}>
                      {formatDate(review.createdAt)}
                    </time>
                  </p>
                </div>
                {review.text ? (
                  <p className="break-words whitespace-pre-line">
                    {review.text}
                  </p>
                ) : (
                  <p className="text-text-2">Rating only, no written review.</p>
                )}
                {review.reply ? (
                  <div className="flex flex-col gap-1 rounded-field bg-surface-subtle p-4">
                    <p className="text-caption font-bold">
                      Your reply ·{' '}
                      <time dateTime={review.reply.repliedAt}>
                        {formatDate(review.reply.repliedAt)}
                      </time>
                    </p>
                    <p className="break-words whitespace-pre-line">
                      {review.reply.text}
                    </p>
                  </div>
                ) : (
                  <ReplyForm reviewId={review.id} />
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={reviews.meta.page}
        totalPages={reviews.meta.totalPages}
        hrefFor={(target) =>
          target === 1 ? '/hotel/reviews' : `/hotel/reviews?page=${target}`
        }
      />
    </div>
  );
}
