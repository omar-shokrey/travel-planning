import { TableShell } from '@/components/ui/table-shell';
import { type Flight, seatsTaken } from '@/lib/airline-flights';
import { cabinLabel } from '@/lib/cabin-class';

/**
 * FLT-29: the seats of each cabin. The API sends the total and what is left,
 * so the seats in between are booked or held for a payment.
 */
export function SeatsTable({ flight }: { flight: Flight }) {
  if (flight.cabins.length === 0)
    return <p className="text-text-2">This flight has no cabins yet.</p>;

  return (
    <TableShell label={`Seats of ${flight.flightNumber}`}>
      <thead>
        <tr>
          <th scope="col">Cabin</th>
          <th scope="col">Total</th>
          <th scope="col">Booked or held</th>
          <th scope="col">Remaining</th>
        </tr>
      </thead>
      <tbody>
        {flight.cabins.map((cabin) => (
          <tr key={cabin.id}>
            <td className="font-semibold whitespace-nowrap">
              {cabinLabel(cabin.cabin)}
            </td>
            <td className="tabular-nums">{cabin.totalSeats}</td>
            <td className="tabular-nums">{seatsTaken(cabin)}</td>
            <td className="tabular-nums">{cabin.availableSeats}</td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}
