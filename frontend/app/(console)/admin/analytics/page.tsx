import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import {
  analyticsHref,
  analyticsParams,
  defaultPeriod,
  hasPeriod,
  periodPresets,
  readAnalyticsQuery,
} from '@/lib/analytics-period';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { AnalyticsFilters } from './_components/analytics-filters';
import { ProvidersTable } from './_components/providers-table';
import { TotalsTiles } from './_components/totals-tiles';

export function generateMetadata(): Metadata {
  return { title: 'Analytics' };
}

type Analytics = Schemas['ProviderAnalyticsResponseDto'];

const PAGE_SIZE = 10;

/** The fields of the filter form, which shows their errors itself. */
const FILTER_FIELDS = ['from', 'to'];

/**
 * BON-01, GEN-05: bookings and revenue per airline and hotel over a period.
 * Read for each request, never cached: every booking changes the numbers.
 */
export default async function AdminAnalyticsPage({
  searchParams,
}: PageProps<'/admin/analytics'>) {
  await requireRole('admin', '/admin/analytics');
  const { query, page } = readAnalyticsQuery(await searchParams);
  // The address always names its period, so it can be shared.
  if (!hasPeriod(query))
    redirect(analyticsHref({ ...query, ...defaultPeriod() }));

  const api = await apiServer();
  let results: Analytics | null = null;
  let failure: ApiError | null = null;
  try {
    ({ data: results } = await api.get<Analytics>(
      '/admin/analytics/providers',
      { params: { ...analyticsParams(query, page), limit: PAGE_SIZE } },
    ));
  } catch (error) {
    failure = toApiError(error);
    // A wrong date is shown next to its field. Anything else is for error.tsx.
    if (failure.status !== 400) throw failure;
  }

  const fieldErrors = failure?.fieldErrors ?? {};
  // A message the form cannot show, such as a page that is too high.
  const otherErrors = Object.entries(fieldErrors)
    .filter(([field]) => !FILTER_FIELDS.includes(field))
    .map(([, message]) => message);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">Analytics</h1>
        <p className="text-text-2">
          Paid bookings and revenue of each airline and hotel.
        </p>
      </div>

      <AnalyticsFilters
        query={query}
        presets={periodPresets()}
        errors={fieldErrors}
      />

      {failure &&
        (otherErrors.length > 0 || Object.keys(fieldErrors).length === 0) && (
          <Notice tone="danger">
            {otherErrors.length > 0 ? otherErrors.join(' ') : failure.message}
          </Notice>
        )}

      {results && (
        <>
          <TotalsTiles totals={results.totals} currency={results.currency} />

          {results.providers.meta.total === 0 && (
            <EmptyState
              title="No bookings in this period"
              description={
                query.type
                  ? 'Choose another period, or show airlines and hotels together.'
                  : 'Choose another period to see bookings and revenue.'
              }
              action={
                query.type ? (
                  <LinkButton
                    href={analyticsHref({ ...query, type: '' })}
                    variant="secondary"
                  >
                    Show all providers
                  </LinkButton>
                ) : undefined
              }
            />
          )}

          {/* An address with a page after the last one, such as an old link. */}
          {results.providers.meta.total > 0 &&
            results.providers.items.length === 0 && (
              <EmptyState
                title="This page is empty"
                description="The list has fewer pages than this."
                action={
                  <LinkButton href={analyticsHref(query)} variant="secondary">
                    Go to the first page
                  </LinkButton>
                }
              />
            )}

          {results.providers.items.length > 0 && (
            <>
              <ProvidersTable
                providers={results.providers.items}
                total={results.providers.meta.total}
                currency={results.currency}
                withAirlines={query.type !== 'hotel'}
              />
              <Pagination
                page={results.providers.meta.page}
                totalPages={results.providers.meta.totalPages}
                hrefFor={(target) => analyticsHref(query, target)}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
