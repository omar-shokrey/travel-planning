import { Card } from '@/components/ui/card';
import { Price } from '@/components/ui/price';
import type { Schemas } from '@/lib/api/types';
import { cabinLabel } from '@/lib/cabin-class';
import { arrivalDayNote } from '@/lib/flight-trip';
import { formatDate, formatLocalTime } from '@/lib/format-date';

/**
 * One flight of the booking: the route, the local times at each airport as the
 * API sends them (GEN-06), the cabin and its free bags.
 */
export function TripLeg({
  label,
  flight,
  cabin,
}: {
  label: string;
  flight: Schemas['FlightDetailsResponseDto'];
  cabin: Schemas['FlightDetailsCabinResponseDto'];
}) {
  const dayNote = arrivalDayNote(flight.departureLocal, flight.arrivalLocal);
  return (
    <Card className="flex h-full flex-col gap-2">
      <p className="text-caption font-bold text-text-2">{label}</p>
      <p className="text-card-title">
        {flight.departureAirport} <span aria-hidden>→</span>
        <span className="sr-only">to</span> {flight.arrivalAirport}
      </p>
      <p>
        {flight.airline.name} · {flight.flightNumber}
      </p>
      <p className="text-text-2">
        <time dateTime={flight.departureDateLocal}>
          {formatDate(flight.departureDateLocal)}
        </time>
        , {formatLocalTime(flight.departureLocal)} to{' '}
        {formatLocalTime(flight.arrivalLocal)}
        {dayNote && ` (${dayNote})`}, local times
      </p>
      <p className="text-small text-text-2">
        {cabinLabel(cabin.cabin)} ·{' '}
        <Price amount={cabin.price} currency={cabin.currency} /> a seat ·{' '}
        {cabin.freeBags === 0
          ? 'no free checked bag'
          : `${cabin.freeBags} free checked ${cabin.freeBags === 1 ? 'bag' : 'bags'} of ${cabin.maxBagKg} kg`}
      </p>
    </Card>
  );
}
