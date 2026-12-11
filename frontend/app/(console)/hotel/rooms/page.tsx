import type { Metadata } from 'next';
import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { formatDate } from '@/lib/format-date';
import { AddRoom } from './_components/add-room';
import { RoomActions } from './_components/room-actions';

export const metadata: Metadata = { title: 'Rooms' };

type RoomStatus = Schemas['RoomStatusResponseDto'];

/** How many nights the page shows when no range is chosen. */
const DEFAULT_NIGHTS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/** The API counts in YYYY-MM-DD dates: today and two weeks on, in UTC. */
function defaultRange(): { from: string; to: string } {
  const now = Date.now();
  return {
    from: new Date(now).toISOString().slice(0, 10),
    to: new Date(now + DEFAULT_NIGHTS * DAY_MS).toISOString().slice(0, 10),
  };
}

/** HTL-03 to HTL-06 (rooms) and HTL-08 (status of each night). */
export default async function HotelRoomsPage({
  searchParams,
}: PageProps<'/hotel/rooms'>) {
  const user = await requireRole('hotel_moderator', '/hotel/rooms');
  const hotelId =
    user.assignment?.providerType === 'hotel'
      ? user.assignment.providerId
      : null;

  if (!hotelId) {
    return (
      <>
        <h1 className="text-page-title">Rooms</h1>
        <EmptyState
          title="No hotel assigned yet"
          description="An administrator must assign a hotel to your account. Then you can add its rooms here."
        />
      </>
    );
  }

  const query = await searchParams;
  const defaults = defaultRange();
  const from = one(query.from) || defaults.from;
  const to = one(query.to) || defaults.to;
  const pageNumber = Number(one(query.page));
  const page =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const api = await apiServer();
  let rooms: Paginated<RoomStatus> | null = null;
  let failure: ApiError | null = null;
  try {
    ({ data: rooms } = await api.get<Paginated<RoomStatus>>(
      `/hotels/${encodeURIComponent(hotelId)}/availability`,
      { params: { from, to, page } },
    ));
  } catch (error) {
    failure = toApiError(error);
    // A wrong range is shown next to its field. Anything else is for error.tsx.
    if (failure.status !== 400) throw failure;
  }
  const errors = failure?.fieldErrors ?? {};

  const hrefFor = (target: number) =>
    `/hotel/rooms?from=${from}&to=${to}${target > 1 ? `&page=${target}` : ''}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-page-title">Rooms</h1>
        <AddRoom hotelId={hotelId} />
      </div>

      <Form
        action="/hotel/rooms"
        aria-label="Dates to show"
        className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-start"
      >
        <Field label="From (first night)" error={errors.from}>
          {(control) => (
            <Input {...control} name="from" type="date" defaultValue={from} />
          )}
        </Field>
        <Field
          label="To (day after the last night)"
          hint="Up to 366 nights."
          error={errors.to}
        >
          {(control) => (
            <Input {...control} name="to" type="date" defaultValue={to} />
          )}
        </Field>
        <Button type="submit" variant="secondary" className="md:mt-5">
          Show
        </Button>
      </Form>

      {failure &&
        Object.keys(errors).every(
          (field) => field !== 'from' && field !== 'to',
        ) && <Notice tone="danger">{failure.message}</Notice>}

      {rooms &&
        (rooms.items.length === 0 ? (
          <EmptyState
            title="No rooms yet"
            description="Add your first room, then the nights it can be booked."
          />
        ) : (
          <TableShell
            label={`Status of each room from ${formatDate(from)} to ${formatDate(to)}`}
          >
            <thead>
              <tr>
                <th scope="col">Room</th>
                <th scope="col">
                  Nights from {formatDate(from)} to {formatDate(to)}
                </th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rooms.items.map((room) => (
                <tr key={room.id} className="align-top">
                  <td className="whitespace-nowrap">
                    <span className="block font-semibold">{room.number}</span>
                    <span className="block text-small text-text-2">
                      {room.type}
                    </span>
                    {!room.active && (
                      <span className="mt-1 block">
                        <StatusBadge status="deactivated" />
                      </span>
                    )}
                  </td>
                  <td>
                    <ul className="flex flex-col gap-2">
                      {room.segments.map((segment) => (
                        <li
                          key={segment.from}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <span className="text-small whitespace-nowrap tabular-nums">
                            {formatDate(segment.from)} to{' '}
                            {formatDate(segment.to)}
                          </span>
                          <StatusBadge
                            status={
                              segment.status === 'booked' &&
                              segment.pendingPayment
                                ? 'pending_payment'
                                : segment.status
                            }
                          />
                          {/* A reservation waiting for payment has no reference yet. */}
                          {segment.reference && (
                            <span className="text-small break-all text-text-2">
                              Reservation {segment.reference}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td>
                    <RoomActions
                      hotelId={hotelId}
                      room={{
                        id: room.id,
                        number: room.number,
                        active: room.active,
                        availability: room.availability,
                        blocked: room.blocked,
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        ))}

      {rooms && (
        <Pagination
          page={rooms.meta.page}
          totalPages={rooms.meta.totalPages}
          hrefFor={hrefFor}
        />
      )}
    </div>
  );
}
