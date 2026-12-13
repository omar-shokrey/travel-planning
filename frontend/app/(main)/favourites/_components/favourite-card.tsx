import { Star } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { ListingCard } from '@/components/ui/listing-card';
import { CITIES } from '@/lib/api/mocks/cities';
import { countryName } from '@/lib/api/mocks/countries';
import type { Schemas } from '@/lib/api/types';
import type { Favourite } from '@/lib/favourites';
import { formatDate } from '@/lib/format-date';
import { RemoveFavourite } from './remove-favourite';

/** BON-02: one saved hotel or itinerary, or a note that it is gone. */
export function FavouriteCard({ favourite }: { favourite: Favourite }) {
  const { targetId, hotel, itinerary } = favourite;

  if (hotel) {
    return (
      <ListingCard
        href={`/hotels/${targetId}`}
        title={hotel.name}
        photoUrl={hotel.photoUrl}
        meta={<HotelMeta hotel={hotel} />}
        action={<RemoveFavourite favourite={favourite} name={hotel.name} />}
        className="break-words"
      />
    );
  }
  if (itinerary) {
    return (
      <ListingCard
        href={`/itineraries/${targetId}`}
        title={itinerary.title}
        photoUrl={null}
        meta={<ItineraryMeta itinerary={itinerary} />}
        action={
          <RemoveFavourite favourite={favourite} name={itinerary.title} />
        }
        className="break-words"
      />
    );
  }
  return <UnavailableCard favourite={favourite} />;
}

function HotelMeta({ hotel }: { hotel: Schemas['FavouriteHotelSummaryDto'] }) {
  const city = CITIES.find(({ id }) => id === hotel.cityId);
  return (
    <>
      <p>
        {hotel.starClass}-star hotel · {city?.name ?? hotel.cityId},{' '}
        {countryName(hotel.countryCode)}
      </p>
      <p className="flex items-center gap-1">
        <Star className="size-4 fill-champagne text-champagne" aria-hidden />
        {hotel.ratingCount > 0 ? (
          <span>
            <span className="font-semibold">
              {hotel.averageRating.toFixed(1)}
            </span>{' '}
            out of 5 ({hotel.ratingCount}{' '}
            {hotel.ratingCount === 1 ? 'review' : 'reviews'})
          </span>
        ) : (
          'No reviews yet'
        )}
      </p>
    </>
  );
}

function ItineraryMeta({
  itinerary,
}: {
  itinerary: Schemas['FavouriteItinerarySummaryDto'];
}) {
  return (
    <>
      <p>Itinerary by {itinerary.authorName}</p>
      <p>{itinerary.countries.map(countryName).join(', ')}</p>
      <p>
        Starts{' '}
        <time dateTime={itinerary.startDate}>
          {formatDate(itinerary.startDate)}
        </time>{' '}
        · {itinerary.dayCount} {itinerary.dayCount === 1 ? 'day' : 'days'}
      </p>
    </>
  );
}

/**
 * The API no longer gives the name, so the type and the day it was saved are
 * all there is to recognise it by.
 */
function UnavailableCard({ favourite }: { favourite: Favourite }) {
  const type = favourite.targetType === 'hotel' ? 'hotel' : 'itinerary';
  return (
    <Card className="flex h-full flex-col items-start gap-3 bg-surface-subtle text-text-2">
      <h3 className="text-card-title">No longer available</h3>
      <p>
        This {type} is no longer public. You saved it on{' '}
        <time dateTime={favourite.addedAt}>
          {formatDate(favourite.addedAt)}
        </time>
        .
      </p>
      <div className="mt-auto">
        <RemoveFavourite favourite={favourite} name={`unavailable ${type}`} />
      </div>
    </Card>
  );
}
