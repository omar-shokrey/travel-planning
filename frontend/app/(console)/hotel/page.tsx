import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { HotelPhotos } from './_components/hotel-photos';
import { HotelProfileForm } from './_components/hotel-profile-form';
import { PoliciesForm } from './_components/policies-form';

export const metadata: Metadata = { title: 'Hotel console' };

type Hotel = Schemas['HotelDetailsResponseDto'];

/** HTL-01 (profile and photos), HTL-09 (times) and HTL-10 (cancellation). */
export default async function HotelPage() {
  const user = await requireRole('hotel_moderator', '/hotel');
  const hotelId =
    user.assignment?.providerType === 'hotel'
      ? user.assignment.providerId
      : null;

  if (!hotelId) {
    return (
      <>
        <h1 className="text-page-title">Your hotel</h1>
        <EmptyState
          title="No hotel assigned yet"
          description="An administrator must create your hotel and assign it to your account. Then you can edit it here."
        />
      </>
    );
  }

  const api = await apiServer();
  let hotel: Hotel;
  try {
    ({ data: hotel } = await api.get<Hotel>(
      `/hotels/${encodeURIComponent(hotelId)}`,
    ));
  } catch (error) {
    // The route answers 404 for a hotel an administrator deactivated.
    if (toApiError(error).status !== 404) throw error;
    return (
      <>
        <h1 className="text-page-title">Your hotel</h1>
        <EmptyState
          title="Your hotel is not available"
          description="It was deactivated or removed, so it cannot be edited. Ask an administrator."
        />
      </>
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-page-title">{hotel.name}</h1>
        <p className="text-text-2">
          {hotel.ratingCount > 0
            ? `${hotel.averageRating.toFixed(1)} out of 5 from ${hotel.ratingCount} ${hotel.ratingCount === 1 ? 'rating' : 'ratings'}`
            : 'No ratings yet'}
        </p>
      </div>

      <Section id="profile" title="Profile">
        <HotelProfileForm hotel={hotel} />
      </Section>

      <Section id="photos" title="Photos">
        <HotelPhotos hotelId={hotel.id} photos={hotel.photos} />
      </Section>

      <Section id="policies" title="Check-in, check-out and cancellation">
        <PoliciesForm hotelId={hotel.id} policy={hotel.policy} />
      </Section>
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
    <Card>
      <section aria-labelledby={id} className="flex flex-col gap-4">
        <h2 id={id} className="text-section">
          {title}
        </h2>
        {children}
      </section>
    </Card>
  );
}
