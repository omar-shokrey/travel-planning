import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Schemas } from '@/lib/api/types';
import { cabinLabel } from '@/lib/cabin-class';
import { formatLocalDateTime } from '@/lib/format-date';
import { Fact } from '../../../_components/fact';

/**
 * One flight of the booking. The times are the local ones of each airport, as
 * the API sends them (GEN-06), with their distance from UTC.
 */
export function BookedFlight({
  label,
  segment,
  flight,
  airline,
  chosenSeats,
}: {
  /** "Outbound", "Return", or "Flight" for a one-way booking. */
  label: string;
  segment: Schemas['FlightBookingSegmentResponseDto'];
  flight: Schemas['FlightResponseDto'] | null;
  /** The airline's name, when it could be read. */
  airline: string | undefined;
  /** The seat numbers chosen so far, such as "12C". */
  chosenSeats: string[];
}) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <p className="text-caption font-bold text-text-2">{label}</p>
          {flight ? (
            <>
              <h3 className="text-card-title">
                {flight.departureAirport} <span aria-hidden>→</span>
                <span className="sr-only">to</span> {flight.arrivalAirport}
              </h3>
              <p className="text-text-2">
                {[airline, flight.flightNumber].filter(Boolean).join(' · ')}
              </p>
            </>
          ) : (
            <h3 className="text-card-title">This flight no longer exists</h3>
          )}
        </div>
        {flight && flight.status !== 'scheduled' && (
          <StatusBadge status={flight.status} />
        )}
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        {flight && (
          <>
            <Fact label="Departure">
              {formatLocalDateTime(flight.departureLocal)} (UTC
              {flight.departureUtcOffset})
            </Fact>
            <Fact label="Arrival">
              {formatLocalDateTime(flight.arrivalLocal)} (UTC
              {flight.arrivalUtcOffset})
            </Fact>
          </>
        )}
        <Fact label="Cabin">{cabinLabel(segment.cabin)}</Fact>
        <Fact label="Seats">
          {segment.seatsReserved}
          {chosenSeats.length > 0 && ` (${chosenSeats.join(', ')})`}
        </Fact>
      </dl>
    </Card>
  );
}
