import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { TableShell } from '@/components/ui/table-shell';
import { PROVIDER_TYPE_LABELS } from '@/lib/admin-providers';
import type { Schemas } from '@/lib/api/types';
import { largestNet, netBarWidth } from '@/lib/net-bar-width';

/** BON-01: one row per airline or hotel, in the order of the API. */
export function ProvidersTable({
  providers,
  total,
  currency,
  withAirlines,
}: {
  providers: Schemas['ProviderAnalyticsDto'][];
  /** How many providers the period has, on all pages. */
  total: number;
  currency: string;
  /** Airlines can be in the list, so a booking can count more than once. */
  withAirlines: boolean;
}) {
  const largest = largestNet(providers);

  return (
    <section aria-labelledby="providers" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="providers" className="text-section">
          Providers
        </h2>
        <p className="text-text-2" role="status">
          {total === 1 ? '1 provider' : `${total} providers`}, highest net
          revenue first
        </p>
      </div>
      <TableShell label="Bookings and revenue per provider">
        <thead>
          <tr>
            <th scope="col">Provider</th>
            <th scope="col">Type</th>
            <th scope="col" className="text-right">
              Bookings
            </th>
            <th scope="col" className="text-right">
              Cancelled
            </th>
            <th scope="col" className="text-right">
              Gross
            </th>
            <th scope="col" className="text-right">
              Refunded
            </th>
            <th scope="col" className="text-right">
              Net revenue
            </th>
          </tr>
        </thead>
        <tbody>
          {providers.map((provider) => (
            <tr key={`${provider.providerType}-${provider.providerId}`}>
              <td className="min-w-48">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{provider.name}</span>
                  {provider.active === false && <Badge>Deactivated</Badge>}
                  {provider.active === null && <Badge>Removed</Badge>}
                </span>
              </td>
              <td>{PROVIDER_TYPE_LABELS[provider.providerType]}</td>
              <td className="text-right tabular-nums">{provider.bookings}</td>
              <td className="text-right tabular-nums">{provider.cancelled}</td>
              <td className="text-right whitespace-nowrap">
                <Price amount={provider.grossRevenue} currency={currency} />
              </td>
              <td className="text-right whitespace-nowrap">
                <Price amount={provider.refunded} currency={currency} />
              </td>
              <td>
                <div className="flex items-center justify-end gap-3">
                  {/* The amount next to it says the same in text. */}
                  <div
                    aria-hidden
                    className="h-2 w-32 shrink-0 overflow-hidden rounded-pill bg-surface-hover"
                  >
                    <div
                      className="h-full rounded-pill bg-champagne-text"
                      style={{
                        width: `${netBarWidth(provider.netRevenue, largest)}%`,
                      }}
                    />
                  </div>
                  <Price
                    amount={provider.netRevenue}
                    currency={currency}
                    className="min-w-28 text-right whitespace-nowrap"
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </TableShell>
      {withAirlines && (
        <p className="text-caption text-text-2">
          A booking with flights of several airlines counts once for each
          airline, but once in the totals.
        </p>
      )}
    </section>
  );
}
