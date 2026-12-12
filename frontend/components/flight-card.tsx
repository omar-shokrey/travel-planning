import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import type { Schemas } from '@/lib/api/types';
import { cabinLabel } from '@/lib/cabin-class';
import { cn } from '@/lib/cn';
import { formatDate, formatLocalTime } from '@/lib/format-date';
import { formatDuration } from '@/lib/flight-search';

type Flight = Schemas['FlightSearchResultResponseDto'];

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * One flight of a search (FLT-11). Times are local to each airport, as the
 * API sends them (GEN-06). It opens the details page, where the booking starts.
 */
export function FlightCard({
  flight,
  detailsHref,
  selected = false,
  action,
}: {
  flight: Flight;
  /** `flightDetailsHref()` with the cabin and the passengers of the search. */
  detailsHref: string;
  /** Picked as one of the two flights of a round trip. */
  selected?: boolean;
  /** Another button next to "View details", such as the pick of a round trip. */
  action?: ReactNode;
}) {
  const arrivesLater =
    flight.arrivalLocal.slice(0, 10) !== flight.departureLocal.slice(0, 10);

  return (
    <Card
      className={cn(
        'flex h-full flex-col gap-4',
        selected && 'ring-2 ring-text',
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-card-title">
          {flight.airline.name}
          <span className="font-normal text-text-2">
            {' '}
            · {flight.flightNumber}
          </span>
        </h3>
        <div className="flex items-center gap-2">
          {selected && <Badge>Selected</Badge>}
          <p className="text-small text-text-2">
            {formatDate(flight.departureLocal)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <Stop
          time={formatLocalTime(flight.departureLocal)}
          airport={flight.departureAirport}
          offset={flight.departureUtcOffset}
        />
        <p className="text-center text-small text-text-2">
          {formatDuration(flight.departureAt, flight.arrivalAt)}
        </p>
        <Stop
          time={formatLocalTime(flight.arrivalLocal)}
          airport={flight.arrivalAirport}
          offset={flight.arrivalUtcOffset}
          note={arrivesLater ? formatDate(flight.arrivalLocal) : undefined}
          end
        />
      </div>

      <ul className="flex flex-col divide-y divide-border-soft border-t border-border-soft">
        {flight.cabins.map((cabin) => (
          <li
            key={cabin.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3 not-last:pb-3"
          >
            <div className="flex flex-col">
              <span className="font-semibold">{cabinLabel(cabin.cabin)}</span>
              <span className="text-small text-text-2">
                {plural(cabin.availableSeats, 'seat', 'seats')} left ·{' '}
                {cabin.freeBags === 0
                  ? 'No free bag'
                  : `${plural(cabin.freeBags, 'free bag', 'free bags')} up to ${cabin.maxBagKg} kg`}
              </span>
            </div>
            <Price
              amount={cabin.price}
              currency={cabin.currency}
              per="per person"
            />
          </li>
        ))}
      </ul>

      <div className="mt-auto flex flex-wrap justify-end gap-3">
        <LinkButton
          href={detailsHref}
          variant={action ? 'ghost' : 'secondary'}
          prefetch={false}
        >
          View details
          <span className="sr-only"> of flight {flight.flightNumber}</span>
        </LinkButton>
        {action}
      </div>
    </Card>
  );
}

function Stop({
  time,
  airport,
  offset,
  note,
  end = false,
}: {
  time: string;
  airport: string;
  offset: string;
  note?: string;
  end?: boolean;
}) {
  return (
    <div className={end ? 'text-right' : undefined}>
      <p className="text-section tabular-nums">{time}</p>
      <p className="font-semibold">{airport}</p>
      <p className="text-caption text-text-2">
        Local time, UTC{offset}
        {note && (
          <>
            <br />
            {note}
          </>
        )}
      </p>
    </div>
  );
}
