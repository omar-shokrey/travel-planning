import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { loginPath } from '@/lib/auth/next-path';
import { can } from '@/lib/auth/roles';
import { getUser } from '@/lib/auth/server';
import type { CabinClass } from '@/lib/cabin-class';
import { flightSearchHref, readFlightSearch } from '@/lib/flight-search';
import {
  flightBookingHref,
  flightDetailsHref,
  readTripChoice,
  roundTripProblem,
  seatsLeft,
  type TripChoice,
} from '@/lib/flight-trip';
import { AirlineRules } from './_components/airline-rules';
import { BookingPanel, type PanelLeg } from './_components/booking-panel';
import { FareCards } from './_components/fare-cards';
import {
  type Airports,
  FlightFacts,
  FlightTimeline,
} from './_components/flight-timeline';

type Flight = Schemas['FlightDetailsResponseDto'];

/** The largest page the API gives (GEN-05). */
const PAGE_LIMIT = 50;

/**
 * The flight, or `null` for an unknown or malformed id and for a deactivated
 * airline. The title and the page share one call.
 */
const getFlight = cache(async (id: string): Promise<Flight | null> => {
  const api = await apiServer();
  try {
    const { data } = await api.get<Flight>(
      `/flights/${encodeURIComponent(id)}`,
    );
    return data;
  } catch (error) {
    const { status } = toApiError(error);
    if (status === 404 || status === 400) return null;
    throw error;
  }
});

/** The airports by code. Only their names are lost when this call fails. */
async function getAirports(): Promise<Airports> {
  const api = await apiServer();
  try {
    const { data } = await api.get<Paginated<Schemas['AirportResponseDto']>>(
      '/airports',
      { params: { limit: PAGE_LIMIT } },
    );
    return new Map(data.items.map((airport) => [airport.id, airport]));
  } catch {
    return new Map();
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/flights/[id]'>): Promise<Metadata> {
  // A failed call is shown by the page, which makes the same one.
  const flight = await getFlight((await params).id).catch(() => null);
  return {
    title: flight
      ? `${flight.flightNumber} · ${flight.departureAirport} to ${flight.arrivalAirport}`
      : 'Flight',
  };
}

/** Why nobody can book this flight any more (FLT-30), or `null`. */
function closedReason(flight: Flight): string | null {
  switch (flight.status) {
    case 'scheduled':
      return null;
    case 'cancelled':
      return 'The airline cancelled this flight. It cannot be booked.';
    case 'departed':
      return 'This flight has departed. It can no longer be booked.';
  }
}

/** Why no cabin of an open flight can take this party, or `null`. */
function fullReason(flight: Flight, passengers: number): string | null {
  const fits = flight.cabins.some(
    ({ seatsRemaining }) => seatsLeft(seatsRemaining, passengers).bookable,
  );
  if (flight.cabins.length === 0 || fits) return null;
  return flight.cabins.every(({ seatsRemaining }) => seatsRemaining === 0)
    ? 'Every cabin is sold out.'
    : `No cabin has enough seats left for ${passengers} passengers.`;
}

/** The chosen cabin, only while it has a seat for everyone. */
function chosenCabin(
  flight: Flight,
  cabin: CabinClass | undefined,
  passengers: number,
) {
  return flight.cabins.find(
    (candidate) =>
      candidate.cabin === cabin &&
      seatsLeft(candidate.seatsRemaining, passengers).bookable,
  );
}

/**
 * FLT-17, with the return flight of a round trip (FLT-12). Public. The seats
 * change all the time, so it is rendered for each request and never cached.
 */
export default async function FlightPage({
  params,
  searchParams,
}: PageProps<'/flights/[id]'>) {
  const { id } = await params;
  const choice = readTripChoice(await searchParams);

  const [flight, back, airports, user] = await Promise.all([
    getFlight(id),
    choice.returnFlightId ? getFlight(choice.returnFlightId) : null,
    getAirports(),
    getUser(),
  ]);
  if (!flight) notFound();

  const closed = closedReason(flight);
  const full = fullReason(flight, choice.passengers);
  const backFull = back && fullReason(back, choice.passengers);
  const returnProblem = !choice.returnFlightId
    ? null
    : !back
      ? 'The return flight is no longer available.'
      : back.status !== 'scheduled'
        ? `The return flight cannot be booked: it ${back.status === 'cancelled' ? 'was cancelled' : 'has departed'}.`
        : back.cabins.length === 0
          ? 'The return flight has no fares yet.'
          : backFull
            ? `Return flight: ${backFull}`
            : roundTripProblem(flight, back);
  const open = !closed && !full && flight.cabins.length > 0 && !returnProblem;

  const legs: PanelLeg[] = [
    {
      label: 'Outbound',
      flight,
      cabin: chosenCabin(flight, choice.cabin, choice.passengers),
    },
  ];
  if (back) {
    legs.push({
      label: 'Return',
      flight: back,
      cabin: chosenCabin(back, choice.returnCabin, choice.passengers),
    });
  }
  if (legs.length === 1) legs[0].label = 'Flight';

  const hrefWith = (changes: Partial<TripChoice>) =>
    flightDetailsHref(flight.id, { ...choice, ...changes });
  const bookingHref = flightBookingHref(flight.id, choice);
  const searchHref = flightSearchHref(
    readFlightSearch({
      from: flight.departureAirport,
      to: flight.arrivalAirport,
      departureDate: flight.departureDateLocal,
      returnDate: back?.departureDateLocal,
      passengers: String(choice.passengers),
    }).form,
    back ? { outboundFlightId: flight.id, returnFlightId: back.id } : undefined,
  );
  // Two flights of one airline share its policies.
  const policies =
    back && back.airline.id !== flight.airline.id ? [flight, back] : [flight];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-gutter py-8">
      <LinkButton
        href={searchHref}
        variant="ghost"
        className="-ml-6 self-start"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All flights on this date
      </LinkButton>

      <div
        className={
          open
            ? 'grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start lg:gap-12'
            : undefined
        }
      >
        <div className="flex min-w-0 flex-col gap-8">
          <header className="flex flex-col gap-4">
            <h1 className="text-page-title">
              <Route flight={flight} airports={airports} />
            </h1>
            <FlightFacts flight={flight} />
            {closed && <Notice tone="danger">{closed}</Notice>}
            {!closed && full && <Notice>{full} Try another flight.</Notice>}
            {!closed && returnProblem && (
              <div className="flex flex-col items-start gap-3">
                <Notice tone="danger">{returnProblem}</Notice>
                <LinkButton
                  href={hrefWith({
                    returnFlightId: undefined,
                    returnCabin: undefined,
                  })}
                  variant="secondary"
                >
                  Continue without the return flight
                </LinkButton>
              </div>
            )}
          </header>

          <FlightTimeline flight={flight} airports={airports} />
          <section aria-labelledby="fares" className="flex flex-col gap-4">
            <h2 id="fares" className="text-section">
              {open ? 'Choose a cabin' : 'Cabins'}
            </h2>
            <FareCards
              cabins={flight.cabins}
              passengers={choice.passengers}
              selected={choice.cabin}
              hrefFor={open ? (cabin) => hrefWith({ cabin }) : undefined}
            />
          </section>

          {back && (
            <section aria-labelledby="return" className="flex flex-col gap-4">
              <h2 id="return" className="text-section">
                Return: <Route flight={back} airports={airports} />
              </h2>
              <FlightFacts flight={back} />
              <FlightTimeline flight={back} airports={airports} />
              <h3 className="text-card-title">
                {open ? 'Choose a cabin for the return' : 'Cabins'}
              </h3>
              <FareCards
                cabins={back.cabins}
                passengers={choice.passengers}
                selected={choice.returnCabin}
                hrefFor={
                  open ? (returnCabin) => hrefWith({ returnCabin }) : undefined
                }
              />
            </section>
          )}

          {policies.map((leg) => (
            <AirlineRules key={leg.airline.id} flight={leg} />
          ))}
        </div>

        {open && (
          <BookingPanel
            legs={legs}
            passengers={choice.passengers}
            continueHref={user ? bookingHref : loginPath(bookingHref)}
            canBook={!user || can(user, 'user')}
          />
        )}
      </div>
    </div>
  );
}

/** "Cairo (CAI) → New York (JFK)", or the codes alone without the names. */
function Route({ flight, airports }: { flight: Flight; airports: Airports }) {
  const place = (code: string) => {
    const city = airports.get(code)?.cityName;
    return city ? `${city} (${code})` : code;
  };
  return (
    <>
      {place(flight.departureAirport)} <span aria-hidden>→</span>
      <span className="sr-only">to</span> {place(flight.arrivalAirport)}
    </>
  );
}
