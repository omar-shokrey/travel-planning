import type { Metadata } from 'next';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { LocalMoment } from '@/components/ui/local-moment';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { TableShell } from '@/components/ui/table-shell';
import {
  type AdminReport,
  adminReportParams,
  adminReportsHref,
  noReportsTitle,
  readAdminReportFilters,
  REPORT_TYPE_LABELS,
  resolverText,
  waitingTime,
} from '@/lib/admin-reports';
import { apiServer } from '@/lib/api/server';
import type { Paginated } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { ReportFilters } from './_components/report-filters';

export const metadata: Metadata = { title: 'Reports' };

const PAGE_SIZE = 10;

/**
 * GEN-10, GEN-09, GEN-05: the reports, oldest first, so the one that waited
 * longest is on top. Read for each request: it is a work queue.
 */
export default async function AdminReportsPage({
  searchParams,
}: PageProps<'/admin/reports'>) {
  const me = await requireRole('admin', '/admin/reports');
  const { filters, page } = readAdminReportFilters(await searchParams);
  const open = filters.status === 'open';

  const api = await apiServer();
  const { data } = await api.get<Paginated<AdminReport>>('/admin/reports', {
    params: { ...adminReportParams(filters, page), limit: PAGE_SIZE },
  });
  const { items, meta } = data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">Reports</h1>
        <p className="text-text-2">
          Content that users reported, oldest report first.
        </p>
      </div>

      <ReportFilters filters={filters} />

      {meta.total === 0 && (
        <EmptyState
          title={noReportsTitle(filters)}
          description={
            filters.targetType
              ? 'Choose another type or status to see other reports.'
              : open
                ? 'A report appears here when a user reports content.'
                : 'A report appears here after an admin resolves it this way.'
          }
          action={
            filters.targetType ? (
              <LinkButton
                href={adminReportsHref({ ...filters, targetType: '' })}
                variant="secondary"
              >
                Show all types
              </LinkButton>
            ) : undefined
          }
        />
      )}

      {/* A page after the last one: an old link, or the last report of this
          page was just resolved. */}
      {meta.total > 0 && items.length === 0 && (
        <EmptyState
          title="This page is empty"
          description="The list has fewer pages than this."
          action={
            <LinkButton href={adminReportsHref(filters)} variant="secondary">
              Go to the first page
            </LinkButton>
          }
        />
      )}

      {items.length > 0 && (
        <>
          <section aria-label="Results" className="flex flex-col gap-3">
            <p className="text-text-2" role="status">
              {meta.total === 1 ? '1 report' : `${meta.total} reports`}
            </p>
            <TableShell label="Reports">
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Reported on</th>
                  {open ? (
                    <th scope="col">Waiting</th>
                  ) : (
                    <>
                      <th scope="col">Result</th>
                      <th scope="col">Resolved</th>
                    </>
                  )}
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {items.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <Badge>{REPORT_TYPE_LABELS[report.targetType]}</Badge>
                    </td>
                    <td className="min-w-60">
                      <p className="line-clamp-2 wrap-anywhere">
                        {report.reason}
                      </p>
                    </td>
                    <td className="whitespace-nowrap tabular-nums">
                      <LocalMoment value={report.createdAt} />
                    </td>
                    {open ? (
                      <td className="whitespace-nowrap">
                        {waitingTime(report.createdAt)}
                      </td>
                    ) : (
                      <>
                        <td>
                          <StatusBadge status={report.status} />
                        </td>
                        <td className="whitespace-nowrap">
                          <span className="block">
                            By {resolverText(report.resolvedBy, me.id)}
                          </span>
                          {report.resolvedAt && (
                            <span className="block text-small text-text-2 tabular-nums">
                              <LocalMoment value={report.resolvedAt} />
                            </span>
                          )}
                        </td>
                      </>
                    )}
                    <td>
                      <LinkButton
                        href={`/admin/reports/${encodeURIComponent(report.id)}`}
                        variant="secondary"
                        size="sm"
                      >
                        Open
                        <span className="sr-only">
                          the report: {report.reason}
                        </span>
                      </LinkButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </section>
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            hrefFor={(target) => adminReportsHref(filters, target)}
          />
        </>
      )}
    </div>
  );
}
