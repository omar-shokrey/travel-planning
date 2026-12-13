import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { LocalMoment } from '@/components/ui/local-moment';
import { Notice } from '@/components/ui/notice';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  type AdminContent,
  type AdminReport,
  adminReportsHref,
  findReport,
  REPORT_TYPE_LABELS,
  resolverText,
  waitingTime,
} from '@/lib/admin-reports';
import { apiServer } from '@/lib/api/server';
import type { Paginated } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { ContentPreview } from './_components/content-preview';
import { getOrNull } from './_components/get-or-null';
import { ModerationActions } from './_components/moderation-actions';

export const metadata: Metadata = { title: 'Report' };

/** The largest page the API serves (MAX_PAGE_SIZE). */
const PAGE_SIZE = 50;

/**
 * GEN-10: one report with the content it is about, and what the admin can do
 * with both. Read for each request: another admin may have acted meanwhile.
 */
export default async function AdminReportPage({
  params,
}: PageProps<'/admin/reports/[id]'>) {
  const { id } = await params;
  const me = await requireRole(
    'admin',
    `/admin/reports/${encodeURIComponent(id)}`,
  );

  const api = await apiServer();
  const report = await findReport(id, async (status, page) => {
    const { data } = await api.get<Paginated<AdminReport>>('/admin/reports', {
      params: { status, page, limit: PAGE_SIZE },
    });
    return data;
  });
  if (!report) notFound();

  const content = await getOrNull<AdminContent>(
    api,
    `/admin/content/${report.targetType}/${encodeURIComponent(report.targetId)}`,
  );
  const type = REPORT_TYPE_LABELS[report.targetType].toLowerCase();

  return (
    <div className="flex max-w-4xl flex-col items-start gap-6">
      <LinkButton
        href={adminReportsHref({ status: report.status, targetType: '' })}
        variant="ghost"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All {report.status} reports
      </LinkButton>
      {/* Takes the focus after an action, because the pressed button is gone. */}
      <h1 id="report-title" tabIndex={-1} className="text-page-title">
        Reported {type}
      </h1>

      <Section id="report" title="The report">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact term="Status">
            <StatusBadge status={report.status} />
          </Fact>
          <Fact term="Type">{REPORT_TYPE_LABELS[report.targetType]}</Fact>
          <Fact term="Reported on">
            <LocalMoment value={report.createdAt} />
            <span className="block text-small text-text-2">
              Reported by a user
            </span>
          </Fact>
          {report.status === 'open' ? (
            <Fact term="Waiting">{waitingTime(report.createdAt)}</Fact>
          ) : (
            <Fact term="Resolved on">
              {report.resolvedAt ? (
                <LocalMoment value={report.resolvedAt} />
              ) : (
                'Not known'
              )}
              <span className="block text-small text-text-2">
                Resolved by {resolverText(report.resolvedBy, me.id)}
              </span>
            </Fact>
          )}
          <Fact term="Reason" className="sm:col-span-2">
            <span className="wrap-anywhere whitespace-pre-line">
              {report.reason}
            </span>
          </Fact>
        </dl>
      </Section>

      <Section
        id="content"
        title="The content"
        badge={
          content && (
            <Badge
              tone={content.moderation === 'hidden' ? 'danger' : 'success'}
            >
              {content.moderation === 'hidden' ? 'Hidden' : 'Visible'}
            </Badge>
          )
        }
      >
        {content ? (
          <ContentPreview api={api} content={content} />
        ) : (
          <Notice>
            {report.status === 'open'
              ? `The reported ${type} no longer exists, so it cannot be shown or hidden. Dismiss the report or close it as deleted.`
              : `The reported ${type} no longer exists. The report is kept as history.`}
          </Notice>
        )}
      </Section>

      <ModerationActions
        reportId={report.id}
        status={report.status}
        targetType={report.targetType}
        targetId={report.targetId}
        moderation={content?.moderation ?? null}
      />
    </div>
  );
}

function Section({
  id,
  title,
  badge,
  children,
}: {
  id: string;
  title: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="w-full">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id={id} className="text-section">
            {title}
          </h2>
          {badge}
        </div>
        {children}
      </Card>
    </section>
  );
}

function Fact({
  term,
  className,
  children,
}: {
  term: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="text-small text-text-2">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
