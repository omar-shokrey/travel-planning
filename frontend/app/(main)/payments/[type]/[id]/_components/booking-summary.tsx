import { Card } from '@/components/ui/card';
import type { Schemas } from '@/lib/api/types';
import { cabinLabel } from '@/lib/cabin-class';
import { describeCounts } from '@/lib/flight-booking';
import { formatDate, formatLocalDateTime } from '@/lib/format-date';
import { Fact } from '@/app/(main)/trips/_components/fact';
import type { FlightBooking, HotelReservation } from './booking-types';

/** "Outbound", "Return" or "One way": what a segment of a booking is. */
export function segmentLabel(index: number, segments: number): string {
  if (segments < 2) return 'One way';
  return index === 0 ? 'Outbound' : 'Return';
}

/** "FRA to CAI · LH 580": a flight in one line, or why there is none. */
export function flightTitle(
  flight: Pick<
    Schemas['FlightResponseDto'],
    'departureAirport' | 'arrivalAirport' | 'flightNumber'
  > | null,
): string {
  return flight
    ? `${flight.departureAirport} to ${flight.arrivalAirport} · ${flight.flightNumber}`
    : 'This flight no longer exists';
}

/** What a flight booking holds: its flights, cabin and passengers (FLT-23). */
export function FlightSummary({ booking }: { booking: FlightBooking }) {
  const { segments, flights } = booking;
  return (
    <section aria-labelledby="summary" className="flex flex-col gap-4">
      <h2 id="summary" className="text-section">
        Your flight{segments.length > 1 ? 's' : ''}
      </h2>
      <Card className="flex flex-col gap-4">
        <ol className="flex flex-col divide-y divide-border-soft">
          {segments.map((segment, index) => {
            const flight = flights[index] ?? null;
            return (
              <li
                key={index}
                className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0"
              >
                <p className="text-caption font-bold text-text-2">
                  {segmentLabel(index, segments.length)}
                </p>
                <p className="font-semibold break-words">
                  {flightTitle(flight)}
                </p>
                {flight && (
                  <p className="text-text-2">
                    {formatLocalDateTime(flight.departureLocal)} to{' '}
                    {formatLocalDateTime(flight.arrivalLocal)}
                    {' · '}
                    {cabinLabel(segment.cabin)}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        <dl className="grid gap-4 border-t border-border-soft pt-4 sm:grid-cols-2">
          <Fact label="Passengers">
            {describeCounts(booking.passengerCounts)}
          </Fact>
          <Fact label="Times">Local to each airport</Fact>
        </dl>
      </Card>
    </section>
  );
}

/** What a hotel reservation holds: the stay, the rooms and the guests (HTL-17). */
export function HotelSummary({
  reservation,
}: {
  reservation: HotelReservation;
}) {
  const { hotel, guests, checkInTime, checkOutTime, nights } = reservation;
  return (
    <section aria-labelledby="summary" className="flex flex-col gap-4">
      <h2 id="summary" className="text-section">
        Your stay{hotel.name ? ` at ${hotel.name}` : ''}
      </h2>
      <Card className="flex flex-col gap-4">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label="Check-in">{formatDate(reservation.checkIn)}</Fact>
          <Fact label="Check-out">{formatDate(reservation.checkOut)}</Fact>
          <Fact label="Length of stay">
            {nights} {nights === 1 ? 'night' : 'nights'}
          </Fact>
          <Fact label="Guests">
            {describeCounts({ ...guests, infants: 0 })}
          </Fact>
        </dl>
        <ul className="flex flex-col divide-y divide-border-soft border-t border-border-soft">
          {reservation.rooms.map((room, index) => (
            <li key={index} className="py-3 first:pt-4 last:pb-0">
              {room.roomLabel}
            </li>
          ))}
        </ul>
        {(checkInTime || checkOutTime) && (
          <p className="text-small text-text-2">
            {checkInTime && `Check-in from ${checkInTime}. `}
            {checkOutTime && `Check-out by ${checkOutTime}.`}
          </p>
        )}
      </Card>
    </section>
  );
}
