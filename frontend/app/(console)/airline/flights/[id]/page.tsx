import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache, type ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { StatusBadge } from '@/components/ui/status-badge';
import { flightBookingsHref } from '@/lib/airline-flight-bookings';
import {
  airportsLocked,
  AIRPORTS_LOCKED_REASON,
  confirmedBookings,
  type Flight,
} from '@/lib/airline-flights';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requestPath, requireRole } from '@/lib/auth/server';
import { formatLocalDateTime } from '@/lib/format-date';
import {
  DeactivatedNotice,
  loadConsoleAirline,
  NoAirline,
} from '../_components/console-airline';
import { loadAirports } from '../_components/load-airports';
import { CabinsTable } from './_components/cabins-table';
import { CancelFlight } from './_components/cancel-flight';
import { ScheduleForm } from './_components/schedule-form';

type FlightBookings = Schemas['FlightBookingsResponseDto'];

/**
 * The flight with its cabins and bookings, for its airline's moderator only
 * (FLT-29's route: any status, with the seats taken). `null` for an id that
 * is malformed or unknown; `'foreign'` for another airline's flight.
 */
const getFlight = cache(
  async (id: string): Promise<FlightBookings | null | 'foreign'> => {
    try {
      const { data } = await (
        await apiServer()
      ).get<FlightBookings>(`/flights/${encodeURIComponent(id)}/bookings`);
      return data;
    } catch (error) {
      const { status } = toApiError(error);
      if (status === 400 || status === 404) return null;
      if (status === 403) return 'foreign';
      throw error;
    }
  },
);

export async function generateMetadata({
  params,
}: PageProps<'/airline/flights/[id]'>): Promise<Metadata> {
  const found = await getFlight((await params).id).catch(() => null);
  if (found === null) return { title: 'Page not found' };
  if (found === 'foreign') return { title: 'Flight' };
  return { title: `Flight ${found.flight.flightNumber}` };
}

/** Why a flight is read only (FLT-30). */
const READ_ONLY: Record<Exclude<Flight['status'], 'scheduled'>, string> = {
  cancelled:
    'This flight is cancelled, so it can no longer be changed. Its confirmed bookings were cancelled and refunded in full.',
  departed:
    'This flight has departed, so it can no longer be changed or cancelled.',
};

/**
 * FLT-05: the times, the airports (while nothing is booked or held) and the
 * cabins of a scheduled flight (FLT-04). FLT-06: cancel it. FLT-30: a
 * cancelled or departed flight is shown read only.
 */
export default async function AirlineFlightPage({
  params,
}: PageProps<'/airline/flights/[id]'>) {
  const { id } = await params;
  const user = await requireRole(
    'airline_moderator',
    await requestPath(`/airline/flights/${encodeURIComponent(id)}`),
  );
  const api = await apiServer();
  const loaded = await loadConsoleAirline(api, user);
  if ('problem' in loaded)
    return <NoAirline title="Flight" problem={loaded.problem} />;

  const found = await getFlight(id);
  if (found === null) notFound();
  if (found === 'foreign')
    return (
      <>
        <h1 className="text-page-title">Flight</h1>
        <EmptyState
          title="This flight is not one of yours"
          description="It belongs to another airline, so you cannot see or change it."
          action={
            <LinkButton href="/airline/flights" variant="secondary">
              Back to flights
            </LinkButton>
          }
        />
      </>
    );

  const { flight, bookings } = found;
  const editable = flight.status === 'scheduled';
  const confirmed = confirmedBookings(bookings);
  const locked = airportsLocked(flight, confirmed);
  const airports = editable ? await loadAirports(api) : [];

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Link
        href="/airline/flights"
        className="inline-flex min-h-11 items-center gap-2 self-start font-semibold underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to flights
      </Link>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-page-title">Flight {flight.flightNumber}</h1>
          <StatusBadge status={flight.status} />
        </div>
        <p className="text-text-2">
          {flight.departureAirport} to {flight.arrivalAirport}, departs{' '}
          {formatLocalDateTime(flight.departureLocal)} local time.{' '}
          {confirmed === 1
            ? '1 confirmed booking.'
            : `${confirmed} confirmed bookings.`}
        </p>
        <LinkButton
          href={flightBookingsHref(flight.id)}
          variant="secondary"
          className="self-start"
        >
          Bookings
        </LinkButton>
      </div>

      <DeactivatedNotice airline={loaded.airline} />
      {!editable && (
        <Notice tone="info">
          {READ_ONLY[flight.status as keyof typeof READ_ONLY]}
        </Notice>
      )}

      <Section id="schedule" title="Times and airports">
        {editable ? (
          <ScheduleForm
            flight={flight}
            airports={airports}
            confirmed={confirmed}
            lockedReason={locked ? AIRPORTS_LOCKED_REASON : undefined}
          />
        ) : (
          <dl className="grid gap-4 md:grid-cols-2">
            <Detail label="From">
              {flight.departureAirport}, {flight.departureTimeZone}
            </Detail>
            <Detail label="To">
              {flight.arrivalAirport}, {flight.arrivalTimeZone}
            </Detail>
            <Detail label="Departure, local time">
              {formatLocalDateTime(flight.departureLocal)} (UTC
              {flight.departureUtcOffset})
            </Detail>
            <Detail label="Arrival, local time">
              {formatLocalDateTime(flight.arrivalLocal)} (UTC
              {flight.arrivalUtcOffset})
            </Detail>
          </dl>
        )}
      </Section>

      <Section id="cabins" title="Cabins">
        <CabinsTable flight={flight} editable={editable} />
      </Section>

      {editable && (
        <Section id="cancel" title="Cancel flight">
          <CancelFlight flight={flight} confirmed={confirmed} />
        </Section>
      )}
    </div>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <section aria-labelledby={id} className="flex flex-col gap-4">
        <h2 id={id} className="text-section">
          {title}
        </h2>
        {children}
      </section>
    </Card>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-small text-text-2">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}
