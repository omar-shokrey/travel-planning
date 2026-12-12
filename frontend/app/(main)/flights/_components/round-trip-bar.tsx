import { Button } from '@/components/ui/button';
import { LinkButton } from '@/components/ui/link-button';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import {
  flightDetailsHref,
  roundTripProblem,
  type TripChoice,
} from '@/lib/flight-trip';
import { formatLocalDateTime } from '@/lib/format-date';

/** What a search result and a flight's details have in common. */
export type PickedFlight = Pick<
  Schemas['FlightDetailsResponseDto'],
  | 'id'
  | 'flightNumber'
  | 'departureAirport'
  | 'arrivalAirport'
  | 'departureAt'
  | 'arrivalAt'
  | 'departureLocal'
>;

/**
 * The picked flight: from the results shown, or from the API when it is on
 * another page of them. A flight that is gone is no longer picked.
 */
export async function findPicked(
  id: string,
  shown: PickedFlight[],
): Promise<PickedFlight | null> {
  if (!id) return null;
  const here = shown.find((flight) => flight.id === id);
  if (here) return here;
  const api = await apiServer();
  try {
    const { data } = await api.get<Schemas['FlightDetailsResponseDto']>(
      `/flights/${encodeURIComponent(id)}`,
    );
    return data.status === 'scheduled' ? data : null;
  } catch (error) {
    const { status } = toApiError(error);
    if (status === 404 || status === 400) return null;
    throw error;
  }
}

/**
 * The two picked flights of a round trip (FLT-12). It stays at the bottom of
 * the window while the lists scroll, and continues once both are there.
 */
export function RoundTripBar({
  outbound,
  back,
  choice,
}: {
  outbound: PickedFlight | null;
  back: PickedFlight | null;
  choice: TripChoice;
}) {
  const problem = outbound && back ? roundTripProblem(outbound, back) : null;
  const hint = !outbound
    ? 'Select an outbound flight to continue.'
    : !back
      ? 'Select a return flight to continue.'
      : problem;

  return (
    <section
      aria-label="Your round trip"
      className="sticky bottom-4 z-10 flex flex-col gap-4 rounded-card bg-surface p-4 shadow-3 md:flex-row md:items-center md:justify-between"
    >
      <dl className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-1">
        <Picked label="Outbound" flight={outbound} />
        <Picked label="Return" flight={back} />
      </dl>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
        {hint && (
          <p id="round-trip-hint" role="status" className="text-text-2">
            {hint}
          </p>
        )}
        {outbound && back && !problem ? (
          <LinkButton
            href={flightDetailsHref(outbound.id, {
              ...choice,
              returnFlightId: back.id,
              returnCabin: choice.cabin,
            })}
            prefetch={false}
          >
            Continue with both flights
          </LinkButton>
        ) : (
          <Button disabled aria-describedby="round-trip-hint">
            Continue with both flights
          </Button>
        )}
      </div>
    </section>
  );
}

function Picked({
  label,
  flight,
}: {
  label: string;
  flight: PickedFlight | null;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-small text-text-2">{label}</dt>
      <dd>
        {flight ? (
          <>
            <span className="font-semibold">{flight.flightNumber}</span>
            <span className="block text-small text-text-2">
              {formatLocalDateTime(flight.departureLocal)}
            </span>
          </>
        ) : (
          'Not selected'
        )}
      </dd>
    </div>
  );
}
