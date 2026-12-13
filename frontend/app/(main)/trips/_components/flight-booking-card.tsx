import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Schemas } from '@/lib/api/types';
import { flightBookingPageHref } from '@/lib/booking-details';
import { cabinLabel } from '@/lib/cabin-class';
import { formatLocalDateTime } from '@/lib/format-date';
import { Fact } from './fact';

type Booking = Schemas['FlightBookingListItemResponseDto'];

/** One flight booking (FLT-25). Times are local to each airport (GEN-06). */
export function FlightBookingCard({ booking }: { booking: Booking }) {
  const passengers = booking.passengers.length;
  const cabins = [
    ...new Set(booking.segments.map(({ cabin }) => cabinLabel(cabin))),
  ];

  return (
    <Card className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h3 className="text-card-title">
            {booking.segments.length > 1 ? 'Round trip' : 'One way'}
          </h3>
          <p className="text-small text-text-2">
            {booking.reference
              ? `Reference ${booking.reference}`
              : 'No reference until it is paid'}
          </p>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <ol className="flex flex-col gap-3">
        {booking.segments.map(({ flight }, index) => (
          <li key={flight?.id ?? index} className="flex flex-col gap-1">
            {flight ? (
              <>
                <p className="font-semibold">
                  {flight.departureAirport} to {flight.arrivalAirport}
                  <span className="font-normal text-text-2">
                    {' '}
                    · {flight.flightNumber}
                  </span>
                </p>
                <p className="text-text-2">
                  {formatLocalDateTime(flight.departureLocal)} to{' '}
                  {formatLocalDateTime(flight.arrivalLocal)}
                </p>
              </>
            ) : (
              <p className="text-text-2">This flight no longer exists.</p>
            )}
          </li>
        ))}
      </ol>

      <dl className="mt-auto grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-3">
        <Fact label="Passengers">{passengers}</Fact>
        <Fact label="Cabin">{cabins.join(', ')}</Fact>
        <Fact label="Total">
          <Price amount={booking.total} currency={booking.currency} />
        </Fact>
      </dl>
      <LinkButton
        href={flightBookingPageHref(booking.id)}
        variant="secondary"
        className="self-start"
      >
        See details
        <span className="sr-only"> of booking {booking.reference}</span>
      </LinkButton>
    </Card>
  );
}
