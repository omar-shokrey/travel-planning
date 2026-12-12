import { Check } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import type { Schemas } from '@/lib/api/types';
import { type CabinClass, cabinLabel } from '@/lib/cabin-class';
import { cn } from '@/lib/cn';
import { seatsLeft } from '@/lib/flight-trip';

type Cabin = Schemas['FlightDetailsCabinResponseDto'];

const CARD = 'flex h-full flex-col gap-2 rounded-card border p-5';

/**
 * One card per cabin (FLT-17). A cabin that can be booked is a link to this
 * page with that cabin, so the choice is in the address and works without
 * JavaScript. Without `hrefFor` nothing can be chosen.
 */
export function FareCards({
  cabins,
  passengers,
  selected,
  hrefFor,
}: {
  cabins: Cabin[];
  passengers: number;
  selected?: CabinClass;
  hrefFor?: (cabin: CabinClass) => string;
}) {
  if (cabins.length === 0) {
    return (
      <p className="text-text-2">The airline has not set any fares yet.</p>
    );
  }
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {cabins.map((cabin) => {
        const seats = seatsLeft(cabin.seatsRemaining, passengers);
        const chosen = cabin.cabin === selected && seats.bookable;
        const content = (
          <>
            <span className="flex min-h-6 items-center justify-between gap-2">
              <span className="text-card-title">{cabinLabel(cabin.cabin)}</span>
              {chosen && (
                <span className="flex items-center gap-1 text-small font-semibold">
                  <Check className="size-4" aria-hidden />
                  Selected
                </span>
              )}
            </span>
            <span className="text-text-2">
              {cabin.freeBags === 0
                ? `No free bag · bags up to ${cabin.maxBagKg} kg`
                : cabin.freeBags === 1
                  ? `1 free bag, up to ${cabin.maxBagKg} kg`
                  : `${cabin.freeBags} free bags, up to ${cabin.maxBagKg} kg each`}
            </span>
            {seats.low ? (
              <Badge tone="warning" className="whitespace-normal">
                {seats.text}
              </Badge>
            ) : (
              <span
                className={seats.bookable ? 'text-text-2' : 'font-semibold'}
              >
                {seats.text}
              </span>
            )}
            <Price
              amount={cabin.price}
              currency={cabin.currency}
              per="per person"
              className="mt-auto pt-2"
            />
          </>
        );

        return (
          <li key={cabin.id}>
            {hrefFor && seats.bookable ? (
              <Link
                href={hrefFor(cabin.cabin)}
                replace
                scroll={false}
                aria-current={chosen ? 'true' : undefined}
                className={cn(
                  CARD,
                  'bg-surface transition-[background-color]',
                  chosen
                    ? 'border-text ring-1 ring-text'
                    : 'border-field-border hover:bg-surface-hover',
                )}
              >
                {content}
              </Link>
            ) : (
              <div
                className={cn(
                  CARD,
                  'border-border bg-surface-subtle text-text-2',
                )}
              >
                {content}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
