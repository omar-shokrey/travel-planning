import { Price } from '@/components/ui/price';
import type { Schemas } from '@/lib/api/types';
import { cabinLabel } from '@/lib/cabin-class';
import { describeCounts, PASSENGER_TYPE_LABELS } from '@/lib/flight-booking';

type Summary = Schemas['FlightBookingSummaryResponseDto'];

/**
 * The summary the API computed (FLT-21): each passenger with the type it
 * derived, the fare and the bag fee on each flight, and the totals. Nothing
 * here is computed in the browser.
 */
export function BookingSummary({ summary }: { summary: Summary }) {
  const back = summary.returnTrip;
  const { currency } = summary;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-text-2">
        {describeCounts(summary.passengerCounts)} ·{' '}
        {summary.seats === 1 ? '1 seat' : `${summary.seats} seats`}
      </p>
      <ol className="flex flex-col divide-y divide-border-soft">
        {summary.passengers.map((passenger, index) => {
          const backPassenger = back?.passengers[index];
          return (
            <li
              key={`${index}-${passenger.passportNumber}`}
              className="flex flex-col gap-1 py-3 first:pt-0"
            >
              <p className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-semibold break-words">
                  {passenger.fullName}
                </span>
                <span className="text-small text-text-2">
                  {PASSENGER_TYPE_LABELS[passenger.type]}
                </span>
              </p>
              <Line
                label={back ? 'Outbound fare' : 'Fare'}
                amount={passenger.fare}
                currency={currency}
              />
              {passenger.extraBags && (
                <Line
                  label={`${back ? 'Outbound bags' : 'Extra bags'}: ${passenger.extraBags.bags}, ${passenger.extraBags.weightKg} kg`}
                  amount={passenger.baggageFee}
                  currency={currency}
                />
              )}
              {backPassenger && (
                <>
                  <Line
                    label="Return fare"
                    amount={backPassenger.fare}
                    currency={currency}
                  />
                  {backPassenger.extraBags && (
                    <Line
                      label={`Return bags: ${backPassenger.extraBags.bags}, ${backPassenger.extraBags.weightKg} kg`}
                      amount={backPassenger.baggageFee}
                      currency={currency}
                    />
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      <dl className="flex flex-col gap-1 border-t border-border-soft pt-3">
        <Total label="Fares" amount={summary.fareTotal} currency={currency} />
        <Total
          label="Extra bags"
          amount={summary.baggageTotal}
          currency={currency}
        />
        <div className="flex items-baseline justify-between gap-2 text-card-title">
          <dt>Total</dt>
          <dd>
            <Price amount={summary.total} currency={currency} />
          </dd>
        </div>
      </dl>
      <ul className="flex flex-col gap-1 text-small text-text-2">
        <li>
          {cabinLabel(summary.cabin)}: {freeBags(summary.baggage)}
        </li>
        {back && (
          <li>
            Return, {cabinLabel(back.cabin)}: {freeBags(back.baggage)}
          </li>
        )}
      </ul>
    </div>
  );
}

function freeBags(baggage: Schemas['SummaryBaggageDto']): string {
  if (baggage.freeBags === 0) return 'no free checked bag';
  return `${baggage.freeBags} free checked ${baggage.freeBags === 1 ? 'bag' : 'bags'} of up to ${baggage.maxBagKg} kg each`;
}

function Line({
  label,
  amount,
  currency,
}: {
  label: string;
  amount: number;
  currency: string;
}) {
  return (
    <p className="flex items-baseline justify-between gap-2 text-small">
      <span className="text-text-2">{label}</span>
      <Price amount={amount} currency={currency} />
    </p>
  );
}

function Total({
  label,
  amount,
  currency,
}: {
  label: string;
  amount: number;
  currency: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-text-2">{label}</dt>
      <dd>
        <Price amount={amount} currency={currency} />
      </dd>
    </div>
  );
}
