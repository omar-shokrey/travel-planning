import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { Price } from '@/components/ui/price';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import {
  adminBookingParams,
  adminBookingsHref,
  hasBookingFilters,
  readAdminBookingFilters,
} from '@/lib/admin-booking-filters';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { formatDate, formatLocalDateTime } from '@/lib/format-date';
import { BookingFilters } from './_components/booking-filters';

export const metadata: Metadata = { title: 'Bookings' };

type Booking = Schemas['AdminBookingResponseDto'];

/** The fields of the filter form, which shows their errors itself. */
const FILTER_FIELDS = ['type', 'status', 'from', 'to'];

/**
 * A trip date. A hotel sends a day (`YYYY-MM-DD`); a flight sends a UTC moment,
 * shown with its time and "UTC": the list has no airport to give a local time.
 */
function TripDate({ value, type }: { value: string | null; type: string }) {
  if (!value) return <span className="text-text-2">Unknown</span>;
  return (
    <time dateTime={value}>
      {type === 'flight'
        ? `${formatLocalDateTime(value.slice(0, 16))} UTC`
        : formatDate(value)}
    </time>
  );
}

/** ACC-17, GEN-05: every flight booking and hotel reservation. Read only. */
export default async function AdminBookingsPage({
  searchParams,
}: PageProps<'/admin/bookings'>) {
  await requireRole('admin', '/admin/bookings');
  const { filters, page } = readAdminBookingFilters(await searchParams);
  const filtered = hasBookingFilters(filters);

  const api = await apiServer();
  let results: Paginated<Booking> | null = null;
  let failure: ApiError | null = null;
  try {
    ({ data: results } = await api.get<Paginated<Booking>>('/admin/bookings', {
      params: adminBookingParams(filters, page),
    }));
  } catch (error) {
    failure = toApiError(error);
    // A wrong filter is shown next to its field. Anything else is for error.tsx.
    if (failure.status !== 400) throw failure;
  }

  const fieldErrors = failure?.fieldErrors ?? {};
  // A message the form cannot show, such as a page that is too high.
  const otherErrors = Object.entries(fieldErrors)
    .filter(([field]) => !FILTER_FIELDS.includes(field))
    .map(([, message]) => message);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">Bookings</h1>
        <p className="text-text-2">
          Every flight booking and hotel reservation. This list is read only.
        </p>
      </div>

      <BookingFilters filters={filters} errors={fieldErrors} />

      {failure &&
        (otherErrors.length > 0 || Object.keys(fieldErrors).length === 0) && (
          <Notice tone="danger">
            {otherErrors.length > 0 ? otherErrors.join(' ') : failure.message}
          </Notice>
        )}

      {results &&
        (results.items.length === 0 ? (
          <EmptyState
            title={
              filtered ? 'No bookings match these filters' : 'No bookings yet'
            }
            description={
              filtered
                ? 'Change or clear the filters to see more bookings.'
                : 'Flight bookings and hotel reservations appear here once users make them.'
            }
            action={
              filtered ? (
                <LinkButton href="/admin/bookings" variant="secondary">
                  Clear filters
                </LinkButton>
              ) : undefined
            }
          />
        ) : (
          <section aria-label="Results" className="flex flex-col gap-3">
            <p className="text-text-2" role="status">
              {results.meta.total === 1
                ? '1 booking'
                : `${results.meta.total} bookings`}
              . Flight times and booking days are in UTC.
            </p>
            <TableShell label="All bookings">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Type</th>
                  <th scope="col">User</th>
                  <th scope="col">Provider</th>
                  <th scope="col">Trip dates</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Status</th>
                  <th scope="col">Booked on</th>
                </tr>
              </thead>
              <tbody>
                {results.items.map((booking) => (
                  <tr key={booking.id}>
                    <td className="font-semibold whitespace-nowrap">
                      {booking.reference ?? (
                        <span className="font-normal text-text-2">
                          None yet
                        </span>
                      )}
                    </td>
                    <td>{booking.type === 'flight' ? 'Flight' : 'Hotel'}</td>
                    <td>
                      <span className="block">{booking.user.name}</span>
                      {booking.user.email && (
                        <span className="block text-small break-all text-text-2">
                          {booking.user.email}
                        </span>
                      )}
                    </td>
                    <td>
                      <ul>
                        {booking.providers.map((provider) => (
                          <li key={`${provider.type}-${provider.id}`}>
                            {provider.name}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="text-small whitespace-nowrap tabular-nums">
                      <span className="block">
                        <TripDate
                          value={booking.dates.start}
                          type={booking.type}
                        />
                      </span>
                      <span className="block text-text-2">
                        to{' '}
                        <TripDate
                          value={booking.dates.end}
                          type={booking.type}
                        />
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      <Price
                        amount={booking.amount}
                        currency={booking.currency}
                      />
                    </td>
                    <td>
                      <StatusBadge status={booking.status} />
                    </td>
                    <td className="whitespace-nowrap tabular-nums">
                      <time dateTime={booking.createdAt}>
                        {formatDate(booking.createdAt)}
                      </time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </section>
        ))}

      {results && (
        <Pagination
          page={results.meta.page}
          totalPages={results.meta.totalPages}
          hrefFor={(target) => adminBookingsHref(filters, target)}
        />
      )}
    </div>
  );
}
