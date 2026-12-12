import Image from 'next/image';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { cn } from '@/lib/cn';

type Photo = Schemas['HotelPhotoResponseDto'];

/** The first photo large, then up to four more (HTL-02). */
export function PhotoGallery({
  hotelName,
  photos,
}: {
  hotelName: string;
  photos: Photo[];
}) {
  if (photos.length === 0) {
    return (
      <div className="flex aspect-[16/9] items-center justify-center rounded-card bg-photo-3 text-text-2 md:aspect-[21/9]">
        No photos yet
      </div>
    );
  }

  const [first, ...rest] = photos.slice(0, 5);
  return (
    <div
      className={cn(
        'grid gap-2 overflow-hidden rounded-card',
        rest.length > 0 && 'md:grid-cols-4 md:grid-rows-2',
      )}
    >
      <div
        className={cn(
          'relative aspect-[4/3] bg-photo-3',
          rest.length > 0 && 'md:col-span-2 md:row-span-2 md:aspect-auto',
        )}
      >
        <Image
          src={imageUrl(first.url)}
          alt={`Photo 1 of ${hotelName}`}
          fill
          priority
          sizes="(width < 46.5rem) 100vw, 50vw"
          className="object-cover"
        />
      </div>
      {rest.map((photo, index) => (
        <div
          key={photo.filename}
          className="relative aspect-[4/3] bg-photo-3 max-md:hidden"
        >
          <Image
            src={imageUrl(photo.url)}
            alt={`Photo ${index + 2} of ${hotelName}`}
            fill
            sizes="25vw"
            className="object-cover"
          />
        </div>
      ))}
    </div>
  );
}
