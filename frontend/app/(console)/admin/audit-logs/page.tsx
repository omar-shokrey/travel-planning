import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { LocalMoment } from '@/components/ui/local-moment';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { TableShell } from '@/components/ui/table-shell';
import {
  adminAuditHref,
  adminAuditParams,
  hasAuditFilters,
  readAdminAuditFilters,
} from '@/lib/admin-audit-filters';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_TARGET_LABELS,
  auditTargetHref,
} from '@/lib/audit-labels';
import { requireRole } from '@/lib/auth/server';
import { AuditFilters } from './_components/audit-filters';

export const metadata: Metadata = { title: 'Audit log' };

type AuditLog = Schemas['AuditLogResponseDto'];

const PAGE_SIZE = 10;

/** The fields of the filter form, which shows their errors itself. */
const FILTER_FIELDS = ['action', 'targetType'];

const LINK =
  'inline-flex min-h-11 min-w-11 items-center font-semibold underline underline-offset-4 hover:no-underline';

/**
 * GEN-07, GEN-05: who did what, to which record, and when, newest first. Read
 * for each request: the log grows with every admin action.
 */
export default async function AdminAuditLogsPage({
  searchParams,
}: PageProps<'/admin/audit-logs'>) {
  const me = await requireRole('admin', '/admin/audit-logs');
  const { filters, page } = readAdminAuditFilters(await searchParams);
  const filtered = hasAuditFilters(filters);

  const api = await apiServer();
  let results: Paginated<AuditLog> | null = null;
  let failure: ApiError | null = null;
  try {
    ({ data: results } = await api.get<Paginated<AuditLog>>(
      '/admin/audit-logs',
      { params: { ...adminAuditParams(filters, page), limit: PAGE_SIZE } },
    ));
  } catch (error) {
    failure = toApiError(error);
    // A wrong filter is explained on the page. Anything else is for error.tsx.
    if (failure.status !== 400) throw failure;
  }

  const fieldErrors = failure?.fieldErrors ?? {};
  // A message the form cannot show, such as an id that is not one.
  const otherErrors = Object.entries(fieldErrors)
    .filter(([field]) => !FILTER_FIELDS.includes(field))
    .map(([, message]) => message);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">Audit log</h1>
        <p className="text-text-2">
          What the administrators did, newest first. Records cannot be changed
          or deleted.
        </p>
      </div>

      <AuditFilters filters={filters} errors={fieldErrors} myId={me.id} />

      {failure &&
        (otherErrors.length > 0 || Object.keys(fieldErrors).length === 0) && (
          <Notice tone="danger">
            {otherErrors.length > 0 ? otherErrors.join(' ') : failure.message}
          </Notice>
        )}

      {results && results.meta.total === 0 && (
        <EmptyState
          title={
            filtered
              ? 'No admin actions match these filters'
              : 'No admin actions yet'
          }
          description={
            filtered
              ? 'Change or clear the filters to see more actions.'
              : 'An action appears here when an administrator manages an account, a provider or reported content.'
          }
          action={
            filtered ? (
              <LinkButton href="/admin/audit-logs" variant="secondary">
                Clear filters
              </LinkButton>
            ) : undefined
          }
        />
      )}

      {/* An address with a page after the last one, such as an old link. */}
      {results && results.meta.total > 0 && results.items.length === 0 && (
        <EmptyState
          title="This page is empty"
          description="The log has fewer pages than this."
          action={
            <LinkButton href={adminAuditHref(filters)} variant="secondary">
              Go to the first page
            </LinkButton>
          }
        />
      )}

      {results && results.items.length > 0 && (
        <>
          <section aria-label="Results" className="flex flex-col gap-3">
            <p className="text-text-2" role="status">
              {results.meta.total === 1
                ? '1 action'
                : `${results.meta.total} actions`}
            </p>
            <TableShell label="Admin actions">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Admin</th>
                  <th scope="col">Action</th>
                  <th scope="col">Target</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {results.items.map((log) => {
                  const targetHref = auditTargetHref(
                    log.action,
                    log.targetType,
                    log.targetId,
                  );
                  return (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap tabular-nums">
                        <LocalMoment value={log.createdAt} />
                      </td>
                      <td className="whitespace-nowrap">
                        <Link
                          href={adminAuditHref({
                            ...filters,
                            adminId: log.adminId,
                          })}
                          className={LINK}
                        >
                          {log.adminId === me.id ? 'You' : log.adminId}
                          <span className="sr-only">
                            , show only the actions of this admin
                          </span>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap">
                        {AUDIT_ACTION_LABELS[log.action] ??
                          log.action.replaceAll('_', ' ')}
                      </td>
                      <td className="whitespace-nowrap">
                        <span className="block">
                          {AUDIT_TARGET_LABELS[log.targetType] ??
                            log.targetType.replaceAll('_', ' ')}
                        </span>
                        {targetHref ? (
                          <Link href={targetHref} className={LINK}>
                            {log.targetId}
                          </Link>
                        ) : (
                          <span className="block text-small text-text-2">
                            {log.targetId}
                          </span>
                        )}
                      </td>
                      <td className="min-w-60 wrap-anywhere">
                        {log.details ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableShell>
          </section>
          <Pagination
            page={results.meta.page}
            totalPages={results.meta.totalPages}
            hrefFor={(target) => adminAuditHref(filters, target)}
          />
        </>
      )}
    </div>
  );
}
