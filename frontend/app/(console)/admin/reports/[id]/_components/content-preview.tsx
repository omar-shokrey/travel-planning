import type { AxiosInstance } from 'axios';
import { Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/status-badge';
import { type AdminContent, contentHref, excerptOf } from '@/lib/admin-reports';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { formatDate } from '@/lib/format-date';
import { getOrNull } from './get-or-null';

const LINK =
  'inline-flex min-h-11 min-w-11 items-center font-semibold underline underline-offset-4 hover:no-underline';

const EXCERPT_LENGTH = 600;

/**
 * GEN-10: the reported content, whoever wrote it and hidden or not. The API
 * gives the author, the post of a comment and the hotel of a review as ids
 * only, so their names are read here. A link is shown only when the page
 * behind it opens for an admin.
 */
export async function ContentPreview({
  api,
  content,
}: {
  api: AxiosInstance;
  content: AdminContent;
}) {
  const { post, comment, review, itinerary } = content;
  const authorId =
    post?.authorId ??
    comment?.authorId ??
    review?.authorId ??
    itinerary?.ownerId;
  const [author, commentPost, hotel] = await Promise.all([
    authorId
      ? getOrNull<Schemas['AuthorPageResponseDto']>(api, `/authors/${authorId}`)
      : null,
    comment
      ? getOrNull<AdminContent>(api, `/admin/content/post/${comment.postId}`)
      : null,
    review
      ? getOrNull<Schemas['HotelDetailsResponseDto']>(
          api,
          `/hotels/${review.hotelId}`,
        )
      : null,
  ]);
  // The posts and itineraries of a deactivated account have no page (ACC-12).
  const href = author && contentHref(content);
  const postHref = commentPost && contentHref(commentPost);

  return (
    <div className="flex flex-col gap-3">
      {post && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-card-title wrap-anywhere">{post.title}</h3>
            <StatusBadge status={post.status} />
          </div>
          <LongText text={post.body} />
          <Photos
            photos={post.images.map((filename) => `/api/uploads/${filename}`)}
          />
        </>
      )}

      {comment && (
        <p className="wrap-anywhere whitespace-pre-line">{comment.body}</p>
      )}

      {review && (
        <>
          <p className="inline-flex items-center gap-1 font-semibold">
            <Star
              className="size-4 fill-champagne text-champagne"
              aria-hidden
            />
            Rated {review.rating} out of 5
          </p>
          {review.text ? (
            <p className="wrap-anywhere whitespace-pre-line">{review.text}</p>
          ) : (
            <p className="text-text-2">No written review.</p>
          )}
        </>
      )}

      {itinerary && (
        <>
          <h3 className="text-card-title wrap-anywhere">{itinerary.title}</h3>
          <p className="text-text-2">
            {itinerary.visibility === 'public' ? 'Public' : 'Private'} · Starts{' '}
            <time dateTime={itinerary.startDate}>
              {formatDate(itinerary.startDate)}
            </time>{' '}
            · {itinerary.dayCount} {itinerary.dayCount === 1 ? 'day' : 'days'}
          </p>
          <ol className="flex flex-col gap-3">
            {itinerary.days.map((day) => (
              <li
                key={day.id}
                className="flex flex-col gap-1 border-l-2 border-border pl-4"
              >
                <p className="font-semibold">Day {day.dayNumber}</p>
                {day.notes && (
                  <p className="wrap-anywhere whitespace-pre-line">
                    {day.notes}
                  </p>
                )}
                {day.activities.map((activity) => (
                  <div key={activity.id} className="flex flex-col gap-1">
                    <p className="wrap-anywhere">{activity.name}</p>
                    {activity.description && (
                      <p className="text-small wrap-anywhere whitespace-pre-line text-text-2">
                        {activity.description}
                      </p>
                    )}
                    <Photos photos={activity.images.map(({ url }) => url)} />
                  </div>
                ))}
                {!day.notes && day.activities.length === 0 && (
                  <p className="text-small text-text-2">Nothing planned.</p>
                )}
              </li>
            ))}
          </ol>
        </>
      )}

      <p className="text-text-2">
        By{' '}
        {author ? (
          <Link href={`/authors/${author.id}`} className={LINK}>
            {author.name}
          </Link>
        ) : (
          'an account that is deactivated or gone'
        )}
      </p>

      {comment && (
        <p className="text-text-2">
          On the post{' '}
          {postHref ? (
            <Link href={postHref} className={LINK}>
              {commentPost?.post?.title}
            </Link>
          ) : (
            `${commentPost?.post?.title ?? 'that is gone'} (no public page)`
          )}
        </p>
      )}

      {review && (
        <p className="text-text-2">
          About the hotel{' '}
          {hotel ? (
            <Link href={`/hotels/${hotel.id}`} className={LINK}>
              {hotel.name}
            </Link>
          ) : (
            'that is deactivated or gone'
          )}
        </p>
      )}

      {(post || itinerary) &&
        (href ? (
          <Link href={href} className={`${LINK} w-fit`}>
            Open the public page
          </Link>
        ) : (
          <p className="text-small text-text-2">
            It has no public page at the moment.
          </p>
        ))}
    </div>
  );
}

/** The start of a long text, with the rest one press away. */
function LongText({ text }: { text: string }) {
  const excerpt = excerptOf(text, EXCERPT_LENGTH);
  const style = 'wrap-anywhere whitespace-pre-line';
  if (excerpt === text) return <p className={style}>{text}</p>;

  return (
    <div className="flex flex-col gap-1">
      <p className={style}>{excerpt}</p>
      <details>
        <summary className="min-h-11 w-fit cursor-pointer content-center font-semibold underline underline-offset-4">
          Read the whole text
        </summary>
        <p className={style}>{text}</p>
      </details>
    </div>
  );
}

function Photos({ photos }: { photos: string[] }) {
  if (photos.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {photos.map((photo, index) => (
        <li
          key={photo}
          className="relative size-28 overflow-hidden rounded-field bg-photo-3"
        >
          <Image
            src={imageUrl(photo)}
            alt={`Photo ${index + 1} of the reported content`}
            fill
            sizes="7rem"
            className="object-cover"
          />
        </li>
      ))}
    </ul>
  );
}
