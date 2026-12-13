import { Luggage, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Price } from '@/components/ui/price';
import type { Schemas } from '@/lib/api/types';
import { flightPolicyLines } from '@/lib/cancellation-tiers';

/** The extra-bag rule (FLT-08) and the cancellation policy (FLT-09). */
export function AirlineRules({
  flight,
}: {
  flight: Schemas['FlightDetailsResponseDto'];
}) {
  const id = `rules-${flight.airline.id}`;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-section">
        {flight.airline.name} policies
      </h2>
      <div className="flex flex-col divide-y divide-border-soft">
        <Rule
          icon={<Luggage className="size-5 shrink-0" aria-hidden />}
          title="Extra bags"
        >
          {flight.extraBagPrice === null || flight.maxExtraBags === 0 ? (
            <p>This airline sells no extra bags</p>
          ) : (
            <p>
              Extra bag:{' '}
              <Price
                amount={flight.extraBagPrice}
                currency={flight.extraBagCurrency}
              />{' '}
              each, up to {flight.maxExtraBags} per passenger
            </p>
          )}
        </Rule>
        <Rule
          icon={<Undo2 className="size-5 shrink-0" aria-hidden />}
          title="Cancellation and refund"
        >
          <ul className="flex flex-col gap-1">
            {flightPolicyLines(flight.cancellationTiers).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Rule>
      </div>
    </section>
  );
}

function Rule({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3 py-4">
      {icon}
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-card-title">{title}</h3>
        <div className="text-text-2">{children}</div>
      </div>
    </div>
  );
}
