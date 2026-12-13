import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import type { FlightBooking } from '@/lib/airline-flight-bookings';
import { cabinLabel } from '@/lib/cabin-class';
import { PASSENGER_TYPE_LABELS } from '@/lib/flight-booking';

/** FLT-29: the paid bookings of a flight, by reference as the API sends them. */
export function BookingsTable({
  label,
  bookings,
}: {
  label: string;
  bookings: FlightBooking[];
}) {
  return (
    <TableShell label={label}>
      <thead>
        <tr>
          <th scope="col">Reference</th>
          <th scope="col">Passengers</th>
          <th scope="col">Cabin</th>
          <th scope="col">Seats</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {bookings.map((booking) => (
          <tr key={booking.bookingId} className="align-top">
            <td className="font-mono font-semibold whitespace-nowrap">
              {booking.reference}
            </td>
            <td>
              <ul className="flex flex-col gap-1">
                {booking.passengers.map(({ fullName, type }, index) => (
                  <li key={index} className="whitespace-nowrap">
                    <bdi>{fullName}</bdi>{' '}
                    <span className="text-small text-text-2">
                      ({PASSENGER_TYPE_LABELS[type]})
                    </span>
                  </li>
                ))}
              </ul>
            </td>
            <td className="whitespace-nowrap">{cabinLabel(booking.cabin)}</td>
            <td className="tabular-nums">{booking.seats}</td>
            <td>
              <StatusBadge status={booking.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}
