import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Price } from '@/components/ui/price';
import type { Schemas } from '@/lib/api/types';
import { cabinLabel } from '@/lib/cabin-class';

export interface PanelLeg {
  label: string;
  flight: Schemas['FlightDetailsResponseDto'];
  /** The chosen cabin, when it still has enough seats. */
  cabin?: Schemas['FlightDetailsCabinResponseDto'];
}

/** What is chosen so far, and the one way on to the booking (FLT-19). */
export function BookingPanel({
  legs,
  passengers,
  continueHref,
  canBook,
}: {
  legs: PanelLeg[];
  passengers: number;
  continueHref: string;
  /** False for a staff account: the API books for travellers only. */
  canBook: boolean;
}) {
  const missing = legs.filter(({ cabin }) => !cabin);

  return (
    <Card className="flex flex-col gap-4 lg:sticky lg:top-header lg:mt-2">
      <h2 className="text-section">Your choice</h2>
      <dl className="flex flex-col gap-3">
        {legs.map(({ label, flight, cabin }) => (
          <div key={flight.id} className="flex flex-col gap-1">
            <dt className="text-small text-text-2">
              {label} · {flight.flightNumber}
            </dt>
            <dd className="flex flex-wrap justify-between gap-x-4">
              {cabin ? (
                <>
                  <span className="font-semibold">
                    {cabinLabel(cabin.cabin)}
                  </span>
                  <Price
                    amount={cabin.price}
                    currency={cabin.currency}
                    per="per person"
                  />
                </>
              ) : (
                'No cabin chosen'
              )}
            </dd>
          </div>
        ))}
        <div className="flex flex-col gap-1">
          <dt className="text-small text-text-2">Passengers</dt>
          <dd className="font-semibold">{passengers}</dd>
        </div>
      </dl>
      {!canBook ? (
        <Notice>
          Only traveller accounts can book. Log in with one to continue.
        </Notice>
      ) : missing.length > 0 ? (
        <>
          <Button disabled aria-describedby="choose-cabin">
            Continue to booking
          </Button>
          <p id="choose-cabin" className="text-text-2">
            {legs.length === 1
              ? 'Choose a cabin to continue.'
              : `Choose a cabin for the ${missing.map(({ label }) => label.toLowerCase()).join(' and the ')} flight to continue.`}
          </p>
        </>
      ) : (
        <>
          <LinkButton href={continueHref} prefetch={false}>
            Continue to booking
          </LinkButton>
          <p className="text-text-2">
            The total depends on the passengers&apos; ages and extra bags. You
            see it before you pay.
          </p>
        </>
      )}
    </Card>
  );
}
