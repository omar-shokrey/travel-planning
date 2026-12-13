import { Card } from '@/components/ui/card';
import { describeCancellationTiers } from '@/lib/cancellation-tiers';
import { cabinLabel } from '@/lib/cabin-class';
import { baggageLines } from '@/lib/payment';
import { Fact } from '@/app/(main)/trips/_components/fact';
import type { BookingPolicies } from './booking-types';

function Lines({ lines }: { lines: string[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/**
 * The policies of the provider, which the traveller accepts before paying
 * (PAY-02). They are the ones copied into the booking, so they are the ones a
 * later refund uses. An airline's apply to each flight; a hotel's to the stay.
 */
export function PoliciesPanel({
  policies,
  flightTitles,
}: {
  policies: BookingPolicies;
  /** What each flight is called, by flight id. */
  flightTitles: ReadonlyMap<string, string>;
}) {
  return (
    <section aria-labelledby="policies" className="flex flex-col gap-4">
      <h2 id="policies" className="text-section">
        {policies.type === 'flight'
          ? 'Cancellation and baggage policies'
          : 'Cancellation policy and times'}
      </h2>

      {policies.flight?.segments.map((segment, index) => (
        <Card
          key={`${segment.flightId}-${index}`}
          className="flex flex-col gap-4"
        >
          <h3 className="text-card-title break-words">
            {flightTitles.get(segment.flightId) ?? 'Flight'}
            <span className="font-normal text-text-2">
              {' '}
              · {cabinLabel(segment.cabin)}
            </span>
          </h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Fact label="Cancellation">
              <Lines
                lines={describeCancellationTiers(
                  segment.cancellationTiers,
                  'departure',
                )}
              />
            </Fact>
            <Fact label="Baggage">
              <Lines lines={baggageLines(segment.baggage)} />
            </Fact>
          </dl>
        </Card>
      ))}

      {policies.hotel && (
        <Card>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Fact label="Check-in">
              {policies.hotel.checkInTime
                ? `From ${policies.hotel.checkInTime}`
                : 'No time set by the hotel'}
            </Fact>
            <Fact label="Check-out">
              {policies.hotel.checkOutTime
                ? `By ${policies.hotel.checkOutTime}`
                : 'No time set by the hotel'}
            </Fact>
            <div className="sm:col-span-2">
              <Fact label="Cancellation">
                <Lines
                  lines={describeCancellationTiers(
                    policies.hotel.cancellationTiers,
                    'check-in',
                  )}
                />
              </Fact>
            </div>
          </dl>
        </Card>
      )}
    </section>
  );
}
