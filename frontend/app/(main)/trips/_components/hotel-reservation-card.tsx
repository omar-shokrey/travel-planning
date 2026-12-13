import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Schemas } from '@/lib/api/types';
import { hotelBookingPageHref } from '@/lib/booking-details';
import { formatDate } from '@/lib/format-date';
import { Fact } from './fact';

type Reservation = Schemas['HotelReservationListItemDto'];

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** One hotel reservation (HTL-20). Check-in and check-out are plain dates. */
export function HotelReservationCard({
  reservation,
}: {
  reservation: Reservation;
}) {
  const { adults, children } = reservation.guests;
  const guests = [
    plural(adults, 'adult', 'adults'),
    children > 0 && plural(children, 'child', 'children'),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Card className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h3 className="text-card-title">
            {reservation.hotel.name ?? 'This hotel no longer exists'}
          </h3>
          <p className="text-small text-text-2">
            {reservation.reference
              ? `Reference ${reservation.reference}`
              : 'No reference until it is paid'}
          </p>
        </div>
        <StatusBadge status={reservation.status} />
      </div>

      <p className="text-text-2">
        {formatDate(reservation.checkIn)} to {formatDate(reservation.checkOut)}
        {' · '}
        {plural(reservation.nights, 'night', 'nights')}
      </p>

      <dl className="mt-auto grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3">
        <Fact label="Rooms">
          {reservation.rooms.map(({ roomLabel }) => roomLabel).join(', ')}
        </Fact>
        <Fact label="Guests">{guests}</Fact>
        <Fact label="Total">
          <Price amount={reservation.total} currency={reservation.currency} />
        </Fact>
      </dl>
      <LinkButton
        href={hotelBookingPageHref(reservation.id)}
        variant="secondary"
        className="self-start"
      >
        See details
        <span className="sr-only"> of stay {reservation.reference}</span>
      </LinkButton>
    </Card>
  );
}
