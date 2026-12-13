import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { imageUrl } from '@/lib/api-url';
import { cn } from '@/lib/cn';

const PLACEHOLDERS = [
  'bg-photo-1',
  'bg-photo-2',
  'bg-photo-3',
  'bg-photo-4',
  'bg-photo-5',
  'bg-photo-6',
];

/** The same title always gets the same tint, on the server and in the browser. */
function placeholderFor(title: string): string {
  const sum = [...title].reduce((total, c) => total + c.charCodeAt(0), 0);
  return PLACEHOLDERS[sum % PLACEHOLDERS.length];
}

interface ListingCardProps {
  href: string;
  title: string;
  /** The path the API returns, or `null` to show a tint. */
  photoUrl: string | null;
  /** A photo from `public/`, imported by the page. It wins over `photoUrl`. */
  photo?: StaticImageData;
  /** One or two short lines, such as the city and the rating. */
  meta?: ReactNode;
  /** Usually a `Price`. */
  price?: ReactNode;
  /** Usually a "Top rated" `Badge`. */
  badge?: ReactNode;
  /** Usually a `FavouriteButton`. */
  action?: ReactNode;
  className?: string;
}

/**
 * A hotel, itinerary or post in a grid. The whole card opens `href`: the link
 * is the title, stretched over the card, so it is read once and the action on
 * the photo stays a separate control.
 */
export function ListingCard({
  href,
  title,
  photoUrl,
  photo,
  meta,
  price,
  badge,
  action,
  className,
}: ListingCardProps) {
  const src = photo ?? (photoUrl && imageUrl(photoUrl));

  return (
    <article className={cn('group relative flex flex-col gap-3', className)}>
      <div
        className={cn(
          'relative aspect-[4/3] overflow-hidden rounded-t-card rounded-b-photo-bottom',
          !src && placeholderFor(title),
        )}
      >
        {src && (
          <Image
            src={src}
            placeholder={photo ? 'blur' : 'empty'}
            // The title next to it says what the photo shows.
            alt=""
            fill
            sizes="(width < 46.5rem) 100vw, (width < 64rem) 50vw, 25vw"
            className="object-cover transition-[scale] duration-300 group-hover:scale-[1.03]"
          />
        )}
      </div>
      {badge && <div className="absolute top-3 left-3">{badge}</div>}
      <div className="flex flex-col gap-1">
        <h3 className="text-card-title">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-text focus-visible:after:outline-solid"
          >
            {title}
          </Link>
        </h3>
        {meta && <div className="text-text-2">{meta}</div>}
        {price && <div className="text-card-title">{price}</div>}
      </div>
      {/* After the link, so it lies on top of the stretched link. */}
      {action && <div className="absolute top-2 right-2">{action}</div>}
    </article>
  );
}
