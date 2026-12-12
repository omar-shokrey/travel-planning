import type { Metadata } from 'next';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import {
  adminProvidersHref,
  hasProviderFilters,
  type Provider,
  PROVIDER_TYPE_LABELS,
  providerParams,
  providerPlace,
  readProviderFilters,
} from '@/lib/admin-providers';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { ProviderFilters } from './_components/provider-filters';
import { ProviderRowActions } from './_components/provider-row-actions';

export const metadata: Metadata = { title: 'Providers' };

/** The fields of the filter form, which shows their errors itself. */
const FILTER_FIELDS = ['search', 'type', 'active'];

/**
 * ACC-15: every airline and hotel, by name, from `GET /api/admin/providers`,
 * with deactivate and reactivate. FLT-01, HTL-01: the links that create one.
 */
export default async function AdminProvidersPage({
  searchParams,
}: PageProps<'/admin/providers'>) {
  await requireRole('admin', '/admin/providers');
  const { filters, page } = readProviderFilters(await searchParams);
  const filtered = hasProviderFilters(filters);

  let results: Paginated<Provider> | null = null;
  let failure: ApiError | null = null;
  try {
    ({ data: results } = await (
      await apiServer()
    ).get<Paginated<Provider>>('/admin/providers', {
      params: providerParams(filters, page),
    }));
  } catch (error) {
    failure = toApiError(error);
    // A wrong filter is shown next to its field. Anything else is for error.tsx.
    if (failure.status !== 400) throw failure;
  }

  const fieldErrors = failure?.fieldErrors ?? {};
  // A message the form cannot show, such as a page that is too high.
  const otherErrors = Object.entries(fieldErrors)
    .filter(([field]) => !FILTER_FIELDS.includes(field))
    .map(([, message]) => message);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-page-title">Providers</h1>
          <p className="text-text-2">
            Every airline and hotel, by name. A deactivated one is hidden from
            search and cannot be booked.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/admin/providers/new-airline" variant="secondary">
            New airline
          </LinkButton>
          <LinkButton href="/admin/providers/new-hotel" variant="secondary">
            New hotel
          </LinkButton>
        </div>
      </div>

      <ProviderFilters filters={filters} errors={fieldErrors} />

      {failure &&
        (otherErrors.length > 0 || Object.keys(fieldErrors).length === 0) && (
          <Notice tone="danger">
            {otherErrors.length > 0 ? otherErrors.join(' ') : failure.message}
          </Notice>
        )}

      {results &&
        (results.items.length === 0 ? (
          <EmptyState
            title={
              filtered ? 'No providers match these filters' : 'No providers yet'
            }
            description={
              filtered
                ? 'Change or clear the filters to see more providers.'
                : 'Create the first airline or hotel.'
            }
            action={
              filtered ? (
                <LinkButton href="/admin/providers" variant="secondary">
                  Clear filters
                </LinkButton>
              ) : (
                <LinkButton href="/admin/providers/new-airline">
                  New airline
                </LinkButton>
              )
            }
          />
        ) : (
          <section aria-label="Results" className="flex flex-col gap-3">
            <p className="text-text-2" role="status">
              {results.meta.total === 1
                ? '1 provider'
                : `${results.meta.total} providers`}
            </p>
            <TableShell label="All providers">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Type</th>
                  <th scope="col">Code or city</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {results.items.map((provider) => (
                  <tr key={`${provider.type}-${provider.id}`}>
                    <td className="font-semibold">{provider.name}</td>
                    <td>
                      <Badge>{PROVIDER_TYPE_LABELS[provider.type]}</Badge>
                    </td>
                    <td
                      className={provider.type === 'airline' ? 'font-mono' : ''}
                    >
                      {providerPlace(provider) || (
                        <span className="text-text-2">None</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge
                        status={provider.active ? 'active' : 'deactivated'}
                      />
                    </td>
                    <td>
                      <ProviderRowActions provider={provider} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </section>
        ))}

      {results && (
        <Pagination
          page={results.meta.page}
          totalPages={results.meta.totalPages}
          hrefFor={(target) => adminProvidersHref(filters, target)}
        />
      )}
    </div>
  );
}
