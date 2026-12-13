import type { Metadata } from 'next';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import {
  adminAccountParams,
  adminAccountsHref,
  assignedProviderIds,
  canManageAccount,
  hasAccountFilters,
  providerNames,
  readAdminAccountFilters,
  ROLE_LABELS,
} from '@/lib/admin-account-filters';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated, User } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { formatDate } from '@/lib/format-date';
import { AccountFilters } from './_components/account-filters';
import { AccountRowActions } from './_components/account-row-actions';
import { loadProviders } from './_components/load-providers';

export const metadata: Metadata = { title: 'Accounts' };

/** The fields of the filter form, which shows their errors itself. */
const FILTER_FIELDS = ['search', 'role', 'status'];

/**
 * The names of the airlines and hotels the moderators of this page manage.
 * An extra: if the list cannot be read, the table still shows, without them.
 */
async function moderatorProviders(
  api: Awaited<ReturnType<typeof apiServer>>,
  accounts: User[],
): Promise<Map<string, string>> {
  const wanted = assignedProviderIds(accounts);
  if (wanted.size === 0) return new Map();
  try {
    const providers = await loadProviders(
      api,
      (loaded) => providerNames(loaded, wanted).size === wanted.size,
    );
    return providerNames(providers, wanted);
  } catch {
    return new Map();
  }
}

/**
 * ACC-14, GEN-05: every account, newest first. ACC-15, ACC-16, ACC-07a: the
 * actions on users and moderators. ACC-13: the link to add a moderator.
 */
export default async function AdminAccountsPage({
  searchParams,
}: PageProps<'/admin/accounts'>) {
  const me = await requireRole('admin', '/admin/accounts');
  const { filters, page } = readAdminAccountFilters(await searchParams);
  const filtered = hasAccountFilters(filters);

  const api = await apiServer();
  let results: Paginated<User> | null = null;
  let failure: ApiError | null = null;
  try {
    ({ data: results } = await api.get<Paginated<User>>('/admin/accounts', {
      params: adminAccountParams(filters, page),
    }));
  } catch (error) {
    failure = toApiError(error);
    // A wrong filter is shown next to its field. Anything else is for error.tsx.
    if (failure.status !== 400) throw failure;
  }
  const providers = results
    ? await moderatorProviders(api, results.items)
    : new Map<string, string>();

  const fieldErrors = failure?.fieldErrors ?? {};
  // A message the form cannot show, such as a page that is too high.
  const otherErrors = Object.entries(fieldErrors)
    .filter(([field]) => !FILTER_FIELDS.includes(field))
    .map(([, message]) => message);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-page-title">Accounts</h1>
          <p className="text-text-2">
            Every registered user, moderator and administrator, newest first.
          </p>
        </div>
        <LinkButton href="/admin/accounts/new-moderator">
          New moderator
        </LinkButton>
      </div>

      <AccountFilters filters={filters} errors={fieldErrors} />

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
              filtered ? 'No accounts match these filters' : 'No accounts yet'
            }
            description={
              filtered
                ? 'Change or clear the filters to see more accounts.'
                : 'Accounts appear here once people register.'
            }
            action={
              filtered ? (
                <LinkButton href="/admin/accounts" variant="secondary">
                  Clear filters
                </LinkButton>
              ) : undefined
            }
          />
        ) : (
          <section aria-label="Results" className="flex flex-col gap-3">
            <p className="text-text-2" role="status">
              {results.meta.total === 1
                ? '1 account'
                : `${results.meta.total} accounts`}
              . Registration days are in UTC.
            </p>
            <TableShell label="All accounts">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">Provider</th>
                  <th scope="col">Registered on</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {results.items.map((account) => (
                  <tr key={account.id}>
                    <td className="font-semibold">{account.name}</td>
                    <td className="break-all">{account.email}</td>
                    <td>
                      <Badge>
                        {ROLE_LABELS[account.role] ??
                          account.role.replaceAll('_', ' ')}
                      </Badge>
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={account.status} />
                        {account.mustChangePassword && (
                          <Badge tone="warning">Must change password</Badge>
                        )}
                      </div>
                    </td>
                    <td>
                      {account.assignment ? (
                        <>
                          <span className="block">
                            {providers.get(account.assignment.providerId) ??
                              'Unknown provider'}
                          </span>
                          <span className="block text-small text-text-2">
                            {account.assignment.providerType === 'hotel'
                              ? 'Hotel'
                              : 'Airline'}
                          </span>
                        </>
                      ) : (
                        <span className="text-text-2">None</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap tabular-nums">
                      <time dateTime={account.createdAt}>
                        {formatDate(account.createdAt)}
                      </time>
                    </td>
                    <td>
                      {canManageAccount(account, me) ? (
                        <AccountRowActions account={account} />
                      ) : (
                        <span className="text-small text-text-2">
                          {account.id === me.id ? 'You' : 'None'}
                        </span>
                      )}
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
          hrefFor={(target) => adminAccountsHref(filters, target)}
        />
      )}
    </div>
  );
}
