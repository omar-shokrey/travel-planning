import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import type { CabinClass } from '@/lib/cabin-class';
import { bagRule } from '@/lib/flight-booking';
import {
  flightBookingHref,
  flightDetailsHref,
  readTripChoice,
} from '@/lib/flight-trip';
import { BookingForm } from './_components/booking-form';
import { TripLeg } from './_components/trip-leg';

type Flight = Schemas['FlightDetailsResponseDto'];

/**
 * The flight, or `null` for an unknown or malformed id. The title and the page
 * share one call.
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

export async function generateMetadata({
  params,
}: PageProps<'/flights/[id]/book'>): Promise<Metadata> {
  // A failed call is shown by the page, which makes the same one.
  const flight = await getFlight((await params).id).catch(() => undefined);
  if (flight === null) return { title: 'Page not found' };
  return { title: flight ? `Book ${flight.flightNumber}` : 'Book your flight' };
}

function cabinOn(flight: Flight, cabin: CabinClass | undefined) {
  return flight.cabins.find((candidate) => candidate.cabin === cabin);
}

/**
 * FLT-19, FLT-21 and FLT-22: the passengers, their extra bags and the summary
 * of a flight (and its return flight), then the hold. Private: the address
 * keeps its query, so a guest comes back to it after the login (ACC-10). The
 * seats and prices change all the time, so it is rendered for each request.
 */
export default async function FlightBookingPage({
  params,
  searchParams,
}: PageProps<'/flights/[id]/book'>) {
  const { id } = await params;
  const choice = readTripChoice(await searchParams);
  // Only a traveller account can book (the API refuses staff accounts).
  await requireRole('user', flightBookingHref(id, choice));

  const [flight, back] = await Promise.all([
    getFlight(id),
    choice.returnFlightId ? getFlight(choice.returnFlightId) : null,
  ]);
  if (!flight) notFound();

  const detailsHref = flightDetailsHref(flight.id, choice);
  const outboundCabin = cabinOn(flight, choice.cabin);
  const returnCabin = back ? cabinOn(back, choice.returnCabin) : undefined;
  const problem =
    flight.status !== 'scheduled'
      ? 'This flight can no longer be booked.'
      : !outboundCabin
        ? 'Choose a cabin on the flight page first.'
        : choice.returnFlightId && (!back || back.status !== 'scheduled')
          ? 'The return flight can no longer be booked.'
          : back && !returnCabin
            ? 'Choose a cabin for the return flight on the flight page first.'
            : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-gutter py-8">
      <LinkButton
        href={detailsHref}
        variant="ghost"
        className="-ml-6 self-start"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to the flight
      </LinkButton>
      <h1 className="text-page-title">Book your flight</h1>

      {problem || !outboundCabin || !choice.cabin ? (
        <EmptyState
          title="This booking cannot go on"
          description={problem ?? 'Choose a cabin on the flight page first.'}
          action={
            <LinkButton href={detailsHref} variant="secondary">
              Back to the flight
            </LinkButton>
          }
        />
      ) : (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            <li>
              <TripLeg
                label={back ? 'Outbound' : 'Flight'}
                flight={flight}
                cabin={outboundCabin}
              />
            </li>
            {back && returnCabin && (
              <li>
                <TripLeg label="Return" flight={back} cabin={returnCabin} />
              </li>
            )}
          </ul>
          <BookingForm
            flightId={flight.id}
            cabin={choice.cabin}
            outboundRule={bagRule(flight, choice.cabin)}
            returnTrip={
              back && choice.returnCabin
                ? {
                    flightId: back.id,
                    cabin: choice.returnCabin,
                    rule: bagRule(back, choice.returnCabin),
                  }
                : undefined
            }
            seats={choice.passengers}
            detailsHref={detailsHref}
          />
        </>
      )}
    </div>
  );
}
