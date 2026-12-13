import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  filterBookings,
  flightBookingsHref,
  passengersFlying,
  readBookingFilter,
} from '@/lib/airline-flight-bookings';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requestPath, requireRole } from '@/lib/auth/server';
import { formatLocalDateTime } from '@/lib/format-date';
import {
  loadConsoleAirline,
  NoAirline,
} from '../../_components/console-airline';
import { BookingFilterForm } from './_components/booking-filter-form';
import { BookingsTable } from './_components/bookings-table';
import { ExportPassengers } from './_components/export-passengers';
import { SeatsTable } from './_components/seats-table';

type FlightBookings = Schemas['FlightBookingsResponseDto'];

/**
 * `null` for an id that is malformed or unknown, and for another airline's
 * flight: the page does not tell them apart. The title and the page share one
 * call.
 */
const getFlightBookings = cache(
  async (id: string): Promise<FlightBookings | null> => {
    try {
      const { data } = await (
        await apiServer()
      ).get<FlightBookings>(`/flights/${encodeURIComponent(id)}/bookings`);
      return data;
    } catch (error) {
      if ([400, 403, 404].includes(toApiError(error).status)) return null;
      throw error;
    }
  },
);

export async function generateMetadata({
  params,
}: PageProps<'/airline/flights/[id]/bookings'>): Promise<Metadata> {
  const { id } = await params;
  // Without an answer of the API the page shows its error, not "not found".
  const found = await getFlightBookings(id).catch(() => undefined);
  if (found === null) return { title: 'Page not found' };
  return {
    title: found ? `Bookings · ${found.flight.flightNumber}` : 'Bookings',
  };
}

/**
 * FLT-29: the paid bookings of one of the airline's flights, the seats left in
 * each cabin and the passenger list as CSV. Rendered for each request: the
 * answer depends on who is logged in, and bookings and seats change.
 */
export default async function FlightBookingsPage({
  params,
  searchParams,
}: PageProps<'/airline/flights/[id]/bookings'>) {
  const { id } = await params;
  const path = flightBookingsHref(id);
  const user = await requireRole('airline_moderator', await requestPath(path));
  const loaded = await loadConsoleAirline(await apiServer(), user);
  if ('problem' in loaded)
    return <NoAirline title="Bookings" problem={loaded.problem} />;

  const found = await getFlightBookings(id);
  if (!found) notFound();
  const { flight, bookings, passengerCount } = found;
  const filter = readBookingFilter(await searchParams);
  const shown = filterBookings(bookings, filter);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/airline/flights"
        className="inline-flex min-h-11 items-center gap-2 self-start font-semibold underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to flights
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-page-title">
              Bookings of flight {flight.flightNumber}
            </h1>
            <StatusBadge status={flight.status} />
          </div>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-text-2">
            <span className="inline-flex items-center gap-1 font-semibold text-text">
              {flight.departureAirport}
              <ArrowRight className="size-4" role="img" aria-label="to" />
              {flight.arrivalAirport}
            </span>
            <span>
              Departs{' '}
              <time dateTime={flight.departureAt} className="tabular-nums">
                {formatLocalDateTime(flight.departureLocal)}
              </time>{' '}
              local time ({flight.departureTimeZone})
            </span>
          </p>
          <p className="text-card-title">{passengersFlying(passengerCount)}</p>
        </div>
        <ExportPassengers
          flightId={flight.id}
          flightNumber={flight.flightNumber}
          departureDateLocal={flight.departureDateLocal}
        />
      </div>

      <section aria-labelledby="seats" className="flex flex-col gap-4">
        <h2 id="seats" className="text-section">
          Seats
        </h2>
        <SeatsTable flight={flight} />
      </section>

      <section aria-labelledby="bookings" className="flex flex-col gap-4">
        <h2 id="bookings" className="text-section">
          Bookings
        </h2>
        {bookings.length === 0 ? (
          <EmptyState
            title="No bookings yet"
            description="A booking appears here once it is paid."
          />
        ) : (
          <>
            <BookingFilterForm action={path} filter={filter} />
            <p className="text-text-2" role="status">
              {shown.length === 1 ? '1 booking' : `${shown.length} bookings`}
            </p>
            {shown.length === 0 ? (
              <EmptyState
                title={`No ${filter} bookings`}
                description="Choose another status to see the other bookings."
                action={
                  <LinkButton href={path} variant="secondary">
                    Show all bookings
                  </LinkButton>
                }
              />
            ) : (
              <BookingsTable
                label={`Bookings of ${flight.flightNumber}`}
                bookings={shown}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}
