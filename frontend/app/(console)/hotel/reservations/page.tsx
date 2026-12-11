import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { formatDate } from '@/lib/format-date';

export const metadata: Metadata = { title: 'Reservations' };

type Reservation = Schemas['ModeratorReservationResponseDto'];
type Status = Schemas['ModeratorReservationStatus'];

const FILTERS: { value: Status | undefined; label: string }[] = [
  { value: undefined, label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function plural(count: number, single: string, many: string): string {
  return `${count} ${count === 1 ? single : many}`;
}

function hrefFor(status: Status | undefined, page?: number): string {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (page && page > 1) params.set('page', String(page));
  const search = params.toString();
  return search ? `/hotel/reservations?${search}` : '/hotel/reservations';
}

/** HTL-22: the reservations of the moderator's own hotel. */
export default async function HotelReservationsPage({
  searchParams,
}: PageProps<'/hotel/reservations'>) {
  const user = await requireRole('hotel_moderator', '/hotel/reservations');
  const hotelId =
    user.assignment?.providerType === 'hotel'
      ? user.assignment.providerId
      : null;

  if (!hotelId) {
    return (
      <>
        <h1 className="text-page-title">Reservations</h1>
        <EmptyState
          title="No hotel assigned yet"
          description="An administrator must assign a hotel to your account. Then its reservations appear here."
        />
      </>
    );
  }

  const query = await searchParams;
  const status = FILTERS.find(
    ({ value }) => value === one(query.status),
  )?.value;
  const pageNumber = Number(one(query.page));
  const page =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const api = await apiServer();
  const { data } = await api.get<Paginated<Reservation>>(
    `/hotels/${encodeURIComponent(hotelId)}/reservations`,
    { params: { status, page } },
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-page-title">Reservations</h1>

      <nav aria-label="Reservations by status">
        <ul className="flex flex-wrap gap-2">
          {FILTERS.map(({ value, label }) => (
            <li key={label}>
              <LinkButton
                href={hrefFor(value)}
                size="sm"
                variant={value === status ? 'primary' : 'secondary'}
                aria-current={value === status ? 'page' : undefined}
              >
                {label}
              </LinkButton>
            </li>
          ))}
        </ul>
      </nav>

      {data.items.length === 0 ? (
        <EmptyState
          title={status ? `No ${status} reservations` : 'No reservations yet'}
          description={
            status
              ? 'Choose another status to see the other reservations.'
              : 'Reservations appear here once guests have paid for a stay.'
          }
          action={
            status ? (
              <LinkButton href={hrefFor(undefined)} variant="secondary">
                Show all reservations
              </LinkButton>
            ) : undefined
          }
        />
      ) : (
        <TableShell label="Reservations of your hotel">
          <thead>
            <tr>
              <th scope="col">Reference</th>
              <th scope="col">Guest</th>
              <th scope="col">Check in</th>
              <th scope="col">Check out</th>
              <th scope="col">Rooms and guests</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((reservation) => (
              <tr key={reservation.id}>
                <td className="font-semibold whitespace-nowrap">
                  {reservation.reference ?? 'None yet'}
                </td>
                <td>{reservation.guest.name ?? 'Deleted user'}</td>
                <td className="whitespace-nowrap tabular-nums">
                  <time dateTime={reservation.checkIn}>
                    {formatDate(reservation.checkIn)}
                  </time>
                </td>
                <td className="whitespace-nowrap tabular-nums">
                  <time dateTime={reservation.checkOut}>
                    {formatDate(reservation.checkOut)}
                  </time>
                  <span className="block text-small text-text-2">
                    {plural(reservation.nights, 'night', 'nights')}
                  </span>
                </td>
                <td>
                  <ul className="flex flex-col gap-1">
                    {reservation.rooms.map((room, index) => (
                      <li key={`${room.roomLabel}-${index}`}>
                        <span className="font-semibold">{room.roomLabel}</span>
                        <span className="block text-small text-text-2">
                          {plural(room.adults, 'adult', 'adults')}
                          {room.childAges.length > 0 &&
                            `, ${plural(room.childAges.length, 'child', 'children')} (ages ${room.childAges.join(', ')})`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </td>
                <td>
                  <StatusBadge status={reservation.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}

      <Pagination
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        hrefFor={(target) => hrefFor(status, target)}
      />
    </div>
  );
}
