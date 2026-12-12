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
  hasAccountFilters,
  readAdminAccountFilters,
  ROLE_LABELS,
} from '@/lib/admin-account-filters';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated, User } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { formatDate } from '@/lib/format-date';
import { AccountFilters } from './_components/account-filters';

export const metadata: Metadata = { title: 'Accounts' };

/** The fields of the filter form, which shows their errors itself. */
const FILTER_FIELDS = ['search', 'role', 'status'];

/** ACC-14, GEN-05: every account, newest first. Read only. */
export default async function AdminAccountsPage({
  searchParams,
}: PageProps<'/admin/accounts'>) {
  await requireRole('admin', '/admin/accounts');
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

  const fieldErrors = failure?.fieldErrors ?? {};
  // A message the form cannot show, such as a page that is too high.
  const otherErrors = Object.entries(fieldErrors)
    .filter(([field]) => !FILTER_FIELDS.includes(field))
    .map(([, message]) => message);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">Accounts</h1>
        <p className="text-text-2">
          Every registered user, moderator and administrator, newest first.
        </p>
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
                  <th scope="col">Registered on</th>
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
                      <StatusBadge status={account.status} />
                    </td>
                    <td className="whitespace-nowrap tabular-nums">
                      <time dateTime={account.createdAt}>
                        {formatDate(account.createdAt)}
                      </time>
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
