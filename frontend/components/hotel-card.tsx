import { Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Price } from '@/components/ui/price';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { cn } from '@/lib/cn';

type Hotel = Schemas['HotelSearchResultResponseDto'];

const AMENITIES_SHOWN = 4;

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * One hotel of a search (HTL-11); the price is the cheapest free room per
 * night. With `href` the whole card opens the hotel page (HTL-02): the name is
 * the one link, stretched over the card, so it is read once. Without `href`
 * the card opens nothing.
 */
export function HotelCard({ hotel, href }: { hotel: Hotel; href?: string }) {
  const photo = hotel.photos[0];

  return (
    <Card
      className={cn(
        'flex h-full flex-col gap-4',
        href && 'relative transition-[box-shadow] hover:shadow-2',
      )}
    >
      {/* Out to the card's edges: the card keeps its own padding. */}
      <div className="relative -mx-6 -mt-6 aspect-[4/3] overflow-hidden rounded-t-card bg-photo-3">
        {photo && (
          <Image
            src={imageUrl(photo.url)}
            // The name under it says what the photo shows.
            alt=""
            fill
            sizes="(width < 46.5rem) 100vw, (width < 64rem) 50vw, 33vw"
            className="object-cover"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-card-title">
            {href ? (
              <Link
                href={href}
                className="after:absolute after:inset-0 after:rounded-card hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-text focus-visible:after:outline-solid"
              >
                {hotel.name}
              </Link>
            ) : (
              hotel.name
            )}
          </h3>
          <p className="text-small text-text-2">
            {hotel.starClass}-star hotel · {hotel.addressLine}
          </p>
        </div>
        <p className="flex items-center gap-1 text-small">
          <Star className="size-4 fill-champagne text-champagne" aria-hidden />
          {hotel.ratingCount > 0 ? (
            <span>
              <span className="font-semibold">
                {hotel.averageRating.toFixed(1)}
              </span>{' '}
              out of 5 ({plural(hotel.ratingCount, 'review', 'reviews')})
            </span>
          ) : (
            <span className="text-text-2">No reviews yet</span>
          )}
        </p>
        {hotel.amenities.length > 0 && (
          <p className="text-small text-text-2">
            {hotel.amenities.slice(0, AMENITIES_SHOWN).join(' · ')}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-border-soft pt-3">
          <span className="text-small text-text-2">
            {plural(hotel.freeRooms, 'room', 'rooms')} free
          </span>
          <Price
            amount={hotel.lowestPricePerNight}
            currency={hotel.currency}
            per="per night"
            className="text-card-title"
          />
        </div>
      </div>
    </Card>
  );
}
