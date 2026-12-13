import type { ReactNode } from 'react';
import { Price } from '@/components/ui/price';
import type { Schemas } from '@/lib/api/types';
import { cn } from '@/lib/cn';

/** One number with its name. */
function Tile({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 rounded-card bg-surface p-4 shadow-2',
        className,
      )}
    >
      <dt className="text-small text-text-2">{label}</dt>
      <dd className="text-section wrap-anywhere tabular-nums">{children}</dd>
    </div>
  );
}

/** BON-01: the whole period, on every page of the providers. */
export function TotalsTiles({
  totals,
  currency,
}: {
  totals: Schemas['AnalyticsTotalsDto'];
  currency: string;
}) {
  return (
    <section aria-labelledby="totals" className="flex flex-col gap-3">
      <h2 id="totals" className="text-section">
        Totals
      </h2>
      {/* Two counts, then three amounts; all five in one row when it is wide. */}
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-6 xl:grid-cols-5">
        <Tile label="Bookings" className="md:col-span-3 xl:col-span-1">
          {totals.bookings}
        </Tile>
        <Tile label="Cancelled" className="md:col-span-3 xl:col-span-1">
          {totals.cancelled}
        </Tile>
        <Tile label="Gross revenue" className="md:col-span-2 xl:col-span-1">
          <Price amount={totals.grossRevenue} currency={currency} />
        </Tile>
        <Tile label="Refunded" className="md:col-span-2 xl:col-span-1">
          <Price amount={totals.refunded} currency={currency} />
        </Tile>
        <Tile label="Net revenue" className="col-span-2 xl:col-span-1">
          <Price amount={totals.netRevenue} currency={currency} />
        </Tile>
      </dl>
    </section>
  );
}
