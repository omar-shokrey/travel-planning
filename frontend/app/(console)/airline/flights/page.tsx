import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import { flightBookingsHref } from '@/lib/airline-flight-bookings';
import {
  airlineFlightsHref,
  type Flight,
  FLIGHT_STATUS_LABELS,
  FLIGHT_STATUSES,
  flightListParams,
  readFlightFilters,
  seatsTaken,
} from '@/lib/airline-flights';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated } from '@/lib/api/types';
import { requestPath, requireRole } from '@/lib/auth/server';
import { cabinLabel } from '@/lib/cabin-class';
import { formatLocalDateTime } from '@/lib/format-date';
import {
  DeactivatedNotice,
  loadConsoleAirline,
  NoAirline,
} from './_components/console-airline';

export const metadata: Metadata = { title: 'Flights' };

/**
 * FLT-05, FLT-06, FLT-30: the flights of the moderator's airline from
 * `GET /api/airlines/{id}/flights`, upcoming first, 10 a page.
 */
export default async function AirlineFlightsPage({
  searchParams,
}: PageProps<'/airline/flights'>) {
  const user = await requireRole(
    'airline_moderator',
    await requestPath('/airline/flights'),
  );
  const api = await apiServer();
  const loaded = await loadConsoleAirline(api, user);
  if ('problem' in loaded)
    return <NoAirline title="Flights" problem={loaded.problem} />;
  const { airline } = loaded;

  const { status, page } = readFlightFilters(await searchParams);
  let flights: Paginated<Flight> | null = null;
  let failure: ApiError | null = null;
  try {
    ({ data: flights } = await api.get<Paginated<Flight>>(
      `/airlines/${encodeURIComponent(airline.id)}/flights`,
      { params: flightListParams(status, page) },
    ));
  } catch (error) {
    failure = toApiError(error);
    // A page that is too high, for one. Anything else is for error.tsx.
    if (failure.status !== 400) throw failure;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-page-title">Flights</h1>
          <p className="text-text-2">
            The flights of {airline.name}: upcoming first, soonest first, then
            past ones. Times are local to each airport.
          </p>
        </div>
        <LinkButton href="/airline/flights/new">Add flight</LinkButton>
      </div>

      <DeactivatedNotice airline={airline} />

      <Form
        action="/airline/flights"
        role="search"
        aria-label="Filter flights"
        className="grid gap-4 md:grid-cols-[minmax(0,16rem)_auto_auto] md:items-start md:justify-start"
      >
        <Field label="Status" optional error={failure?.fieldErrors.status}>
          {(control) => (
            // The key shows the new value after "Clear filter", too.
            <Select
              key={status}
              {...control}
              name="status"
              defaultValue={status}
            >
              <option value="">Every status</option>
              {FLIGHT_STATUSES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button type="submit" variant="secondary" className="md:mt-5">
          Apply
        </Button>
        {status && (
          <LinkButton
            href="/airline/flights"
            variant="ghost"
            className="md:mt-5"
          >
            Clear filter
          </LinkButton>
        )}
      </Form>

      {failure && !failure.fieldErrors.status && (
        <Notice tone="danger">
          {Object.values(failure.fieldErrors).join(' ') || failure.message}
        </Notice>
      )}

      {flights &&
        (flights.items.length === 0 ? (
          status ? (
            <EmptyState
              title={`No ${FLIGHT_STATUS_LABELS[status].toLowerCase()} flights`}
              description="Choose another status to see more flights."
              action={
                <LinkButton href="/airline/flights" variant="secondary">
                  Clear filter
                </LinkButton>
              }
            />
          ) : (
            <EmptyState
              title="No flights yet"
              description="Add a flight, then its cabins, so travellers can find and book it."
              action={
                <LinkButton href="/airline/flights/new">Add flight</LinkButton>
              }
            />
          )
        ) : (
          <section aria-label="Results" className="flex flex-col gap-3">
            <p className="text-text-2" role="status">
              {flights.meta.total === 1
                ? '1 flight'
                : `${flights.meta.total} flights`}
            </p>
            <TableShell label={`Flights of ${airline.name}`}>
              <thead>
                <tr>
                  <th scope="col">Flight</th>
                  <th scope="col">Route</th>
                  <th scope="col">Departure (local)</th>
                  <th scope="col">Status</th>
                  <th scope="col">Seats taken / total</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {flights.items.map((flight) => (
                  <tr key={flight.id} className="align-top">
                    <td className="font-mono font-semibold">
                      {flight.flightNumber}
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        {flight.departureAirport}
                        <ArrowRight className="size-4" aria-label="to" />
                        {flight.arrivalAirport}
                      </span>
                    </td>
                    <td className="whitespace-nowrap tabular-nums">
                      {formatLocalDateTime(flight.departureLocal)}
                      <span className="block text-small text-text-2">
                        {flight.departureTimeZone}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={flight.status} />
                    </td>
                    <td>
                      {flight.cabins.length === 0 ? (
                        <span className="text-small text-text-2">
                          No cabins yet
                        </span>
                      ) : (
                        <ul className="flex flex-col gap-1 text-small">
                          {flight.cabins.map((cabin) => (
                            <li
                              key={cabin.id}
                              className="whitespace-nowrap tabular-nums"
                            >
                              {cabinLabel(cabin.cabin)}: {seatsTaken(cabin)} /{' '}
                              {cabin.totalSeats}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <Link
                        href={`/airline/flights/${encodeURIComponent(flight.id)}`}
                        aria-label={`${flight.status === 'scheduled' ? 'Edit' : 'View'} ${flight.flightNumber} on ${formatLocalDateTime(flight.departureLocal)}`}
                        className="inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
                      >
                        {flight.status === 'scheduled' ? 'Edit' : 'View'}
                      </Link>
                      <Link
                        href={flightBookingsHref(flight.id)}
                        aria-label={`Bookings of ${flight.flightNumber} on ${formatLocalDateTime(flight.departureLocal)}`}
                        className="ml-4 inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
                      >
                        Bookings
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </section>
        ))}

      {flights && (
        <Pagination
          page={flights.meta.page}
          totalPages={flights.meta.totalPages}
          hrefFor={(target) => airlineFlightsHref(status, target)}
        />
      )}
    </div>
  );
}
