import Image from 'next/image';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { arrivalDayNote, formatMinutes } from '@/lib/flight-trip';
import { formatDate, formatLocalTime } from '@/lib/format-date';

type Flight = Schemas['FlightDetailsResponseDto'];
export type Airports = Map<string, Schemas['AirportResponseDto']>;

/** Who flies it, when it leaves and whether it still goes. */
export function FlightFacts({ flight }: { flight: Flight }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="relative size-11 shrink-0 overflow-hidden rounded-field bg-surface-hover">
        <Image
          src={imageUrl(flight.airline.logoUrl)}
          // The name of the airline is next to it.
          alt=""
          fill
          sizes="2.75rem"
          className="object-cover"
        />
      </span>
      <div className="flex flex-col">
        <p className="font-semibold">
          {flight.airline.name} · {flight.flightNumber}
        </p>
        <p className="text-text-2">
          <time dateTime={flight.departureDateLocal}>
            {formatDate(flight.departureDateLocal)}
          </time>
        </p>
      </div>
      <StatusBadge status={flight.status} />
    </div>
  );
}

/**
 * The departure and the arrival, each in the local time of its airport with
 * the UTC offset, as the API sends them (GEN-06), and the duration between.
 */
export function FlightTimeline({
  flight,
  airports,
}: {
  flight: Flight;
  airports: Airports;
}) {
  return (
    <ol className="flex flex-col rounded-card bg-surface-subtle p-5">
      <Stop
        label="Departure"
        local={flight.departureLocal}
        offset={flight.departureUtcOffset}
        airport={airportName(flight.departureAirport, airports)}
      />
      <li className="flex gap-4">
        <span className="flex w-3 shrink-0 justify-center" aria-hidden>
          <span className="w-0.5 bg-field-border" />
        </span>
        <p className="py-4 text-text-2">
          Duration {formatMinutes(flight.durationMinutes)}
        </p>
      </li>
      <Stop
        label="Arrival"
        local={flight.arrivalLocal}
        offset={flight.arrivalUtcOffset}
        airport={airportName(flight.arrivalAirport, airports)}
        dayNote={arrivalDayNote(flight.departureLocal, flight.arrivalLocal)}
      />
    </ol>
  );
}

function airportName(code: string, airports: Airports): string {
  const airport = airports.get(code);
  return airport ? `${airport.name} (${code})` : code;
}

function Stop({
  label,
  local,
  offset,
  airport,
  dayNote = null,
}: {
  label: string;
  local: string;
  offset: string;
  airport: string;
  dayNote?: string | null;
}) {
  return (
    <li className="flex gap-4">
      <span
        className="mt-1.5 size-3 shrink-0 rounded-pill border-2 border-text"
        aria-hidden
      />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-small text-text-2">{label}</p>
        <p className="flex flex-wrap items-center gap-2 text-card-title tabular-nums">
          <time dateTime={`${local}${offset}`}>
            {formatLocalTime(local)} · UTC{offset}
          </time>
          {dayNote && <Badge>{dayNote}</Badge>}
        </p>
        <p className="break-words">{airport}</p>
        <p className="text-text-2">{formatDate(local)}, local time</p>
      </div>
    </li>
  );
}
