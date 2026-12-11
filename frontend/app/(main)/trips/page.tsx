import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireUser } from '@/lib/auth/server';
import { FlightBookingCard } from './_components/flight-booking-card';
import { HotelReservationCard } from './_components/hotel-reservation-card';

export const metadata: Metadata = { title: 'Trips' };

type Group = Schemas['FlightBookingGroup'];
type FlightBooking = Schemas['FlightBookingListItemResponseDto'];
type HotelReservation = Schemas['HotelReservationListItemDto'];

const GROUPS: { value: Group; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'cancelled', label: 'Cancelled' },
];

const EMPTY: Record<Group, string> = {
  upcoming: 'No upcoming',
  past: 'No past',
  cancelled: 'No cancelled',
};

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** A page number of the address, or `undefined` for the first page. */
function pageOf(value: string | string[] | undefined): number | undefined {
  const page = Number(one(value));
  return Number.isInteger(page) && page > 1 ? page : undefined;
}

/** FLT-25 (flight bookings) and HTL-20 (hotel reservations). */
export default async function TripsPage({ searchParams }: PageProps<'/trips'>) {
  await requireUser('/trips');
  const query: Query = await searchParams;
  const group =
    GROUPS.find(({ value }) => value === one(query.group))?.value ?? 'upcoming';
  const flightsPage = pageOf(query.flightsPage);
  const hotelsPage = pageOf(query.hotelsPage);

  const api = await apiServer();
  const [{ data: flights }, { data: hotels }] = await Promise.all([
    api.get<Paginated<FlightBooking>>('/flight-bookings', {
      params: { group, page: flightsPage },
    }),
    api.get<Paginated<HotelReservation>>('/hotel-bookings', {
      params: { group, page: hotelsPage },
    }),
  ]);

  /** The address of this page with one value changed; the rest is kept. */
  function hrefWith(changes: Record<string, string | number | undefined>) {
    const params = new URLSearchParams();
    const next = { group, flightsPage, hotelsPage, ...changes };
    for (const [name, value] of Object.entries(next)) {
      if (value !== undefined && !(name === 'group' && value === 'upcoming')) {
        params.set(name, String(value));
      }
    }
    const search = params.toString();
    return search ? `/trips?${search}` : '/trips';
  }

  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <h1 className="text-page-title">Trips</h1>

      <nav aria-label="Trips by date">
        <ul className="flex flex-wrap gap-2">
          {GROUPS.map(({ value, label }) => (
            <li key={value}>
              <LinkButton
                href={hrefWith({
                  group: value,
                  flightsPage: undefined,
                  hotelsPage: undefined,
                })}
                variant={value === group ? 'primary' : 'secondary'}
                size="sm"
                aria-current={value === group ? 'page' : undefined}
              >
                {label}
              </LinkButton>
            </li>
          ))}
        </ul>
      </nav>

      <Section id="flights" title="Flights" total={flights.meta.total}>
        {flights.items.length === 0 ? (
          <EmptyState
            title={`${EMPTY[group]} flights`}
            description="Flights you book appear here."
            action={
              <LinkButton href="/" variant="secondary">
                Search flights
              </LinkButton>
            }
          />
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {flights.items.map((booking) => (
              <li key={booking.id}>
                <FlightBookingCard booking={booking} />
              </li>
            ))}
          </ul>
        )}
        <Pagination
          page={flights.meta.page}
          totalPages={flights.meta.totalPages}
          hrefFor={(target) => hrefWith({ flightsPage: target })}
        />
      </Section>

      <Section id="hotels" title="Hotels" total={hotels.meta.total}>
        {hotels.items.length === 0 ? (
          <EmptyState
            title={`${EMPTY[group]} hotel stays`}
            description="Hotel rooms you reserve appear here."
            action={
              <LinkButton href="/" variant="secondary">
                Search hotels
              </LinkButton>
            }
          />
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {hotels.items.map((reservation) => (
              <li key={reservation.id}>
                <HotelReservationCard reservation={reservation} />
              </li>
            ))}
          </ul>
        )}
        <Pagination
          page={hotels.meta.page}
          totalPages={hotels.meta.totalPages}
          hrefFor={(target) => hrefWith({ hotelsPage: target })}
        />
      </Section>
    </div>
  );
}

function Section({
  id,
  title,
  total,
  children,
}: {
  id: string;
  title: string;
  total: number;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-section">
        {title} <span className="text-text-2">({total})</span>
      </h2>
      {children}
    </section>
  );
}
