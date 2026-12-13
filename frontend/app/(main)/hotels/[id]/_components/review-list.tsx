import { Star } from 'lucide-react';
import { ReportButton } from '@/components/report-button';
import type { Schemas } from '@/lib/api/types';
import { formatDate } from '@/lib/format-date';

type Review = Schemas['HotelReviewResponseDto'];

/**
 * HTL-24, GEN-09: the reviews of one page, newest first, with the hotel's reply
 * and a button to report each one. The visitor's own reviews have no button.
 */
export function ReviewList({
  reviews,
  ownIds,
  path,
  signedIn,
}: {
  reviews: Review[];
  /** The reviews the visitor wrote. */
  ownIds: ReadonlySet<string>;
  /** This page, to come back to after the login. */
  path: string;
  signedIn: boolean;
}) {
  return (
    <ul className="flex flex-col divide-y divide-border-soft">
      {reviews.map((review) => (
        <li key={review.id} className="flex flex-col gap-2 py-4 first:pt-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Star
                className="size-4 fill-champagne text-champagne"
                aria-hidden
              />
              <span aria-hidden>{review.rating}/5</span>
              <span className="sr-only">Rated {review.rating} out of 5</span>
            </span>
            <span className="font-semibold">{review.authorName}</span>
            <time
              dateTime={review.createdAt}
              className="text-small text-text-2"
            >
              {formatDate(review.createdAt)}
            </time>
          </div>
          {review.text ? (
            <p className="whitespace-pre-line">{review.text}</p>
          ) : (
            <p className="text-small text-text-2">No written review.</p>
          )}
          {review.reply && (
            <div className="ml-4 flex flex-col gap-1 border-l-2 border-border pl-4">
              <p className="text-small font-semibold">
                Reply from the hotel,{' '}
                <time dateTime={review.reply.repliedAt}>
                  {formatDate(review.reply.repliedAt)}
                </time>
              </p>
              <p className="whitespace-pre-line text-small">
                {review.reply.text}
              </p>
            </div>
          )}
          {!ownIds.has(review.id) && (
            <div>
              <ReportButton
                targetType="review"
                targetId={review.id}
                label="Report review"
                path={path}
                signedIn={signedIn}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
