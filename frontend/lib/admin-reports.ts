import type { Paginated, Schemas } from './api/types.ts';

export type AdminReport = Schemas['AdminReportResponseDto'];
export type AdminContent = Schemas['AdminContentResponseDto'];
export type ReportStatus = Schemas['ReportStatus'];
export type ReportTargetType = Schemas['ReportTargetType'];
/** `null`: the content does not exist any more. */
export type Moderation = AdminContent['moderation'] | null;

/** `Record` makes these complete: a new value of the API fails the type check. */
export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  open: 'Open',
  dismissed: 'Dismissed',
  hidden: 'Hidden',
  deleted: 'Deleted',
};

export const REPORT_TYPE_LABELS: Record<ReportTargetType, string> = {
  post: 'Blog post',
  comment: 'Comment',
  review: 'Hotel review',
  itinerary: 'Itinerary',
};

const REPORT_TYPE_PLURALS: Record<ReportTargetType, string> = {
  post: 'blog posts',
  comment: 'comments',
  review: 'hotel reviews',
  itinerary: 'itineraries',
};

export const REPORT_STATUSES = Object.entries(REPORT_STATUS_LABELS).map(
  ([value, label]) => ({ value: value as ReportStatus, label }),
);

export const REPORT_TYPES = Object.entries(REPORT_TYPE_LABELS).map(
  ([value, label]) => ({ value: value as ReportTargetType, label }),
);

/** The filters of `/admin/reports` (GEN-10), as the API names them. */
export interface AdminReportFilters {
  status: ReportStatus;
  targetType: ReportTargetType | '';
}

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/**
 * Reads the address of `/admin/reports`: the open reports unless it names
 * another status. A value the API does not know is ignored.
 */
export function readAdminReportFilters(query: Query): {
  filters: AdminReportFilters;
  page: number;
} {
  const status = one(query.status);
  const targetType = one(query.targetType);
  const page = Number(one(query.page));
  return {
    filters: {
      status:
        REPORT_STATUSES.find(({ value }) => value === status)?.value ?? 'open',
      targetType:
        REPORT_TYPES.find(({ value }) => value === targetType)?.value ?? '',
    },
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The query of `GET /api/admin/reports`, without empty values. */
export function adminReportParams(
  { status, targetType }: AdminReportFilters,
  page = 1,
): Record<string, string | number> {
  return {
    status,
    ...(targetType && { targetType }),
    ...(page > 1 && { page }),
  };
}

/** The address of a page of the list, so it can be shared. */
export function adminReportsHref(
  { status, targetType }: AdminReportFilters,
  page = 1,
): string {
  const search = new URLSearchParams();
  if (status !== 'open') search.set('status', status);
  if (targetType) search.set('targetType', targetType);
  if (page > 1) search.set('page', String(page));
  const text = search.toString();
  return text ? `/admin/reports?${text}` : '/admin/reports';
}

/** "No open reports", or "No hidden reports of itineraries". */
export function noReportsTitle({
  status,
  targetType,
}: AdminReportFilters): string {
  const title = `No ${REPORT_STATUS_LABELS[status].toLowerCase()} reports`;
  return targetType ? `${title} of ${REPORT_TYPE_PLURALS[targetType]}` : title;
}

const HOUR_MS = 60 * 60 * 1000;

/** How long a report has waited, in whole days or hours: "3 days". */
export function waitingTime(createdAt: string, now = new Date()): string {
  const hours = Math.floor((now.getTime() - Date.parse(createdAt)) / HOUR_MS);
  if (hours < 1) return 'Less than an hour';
  const days = Math.floor(hours / 24);
  if (days < 1) return hours === 1 ? '1 hour' : `${hours} hours`;
  return days === 1 ? '1 day' : `${days} days`;
}

export type ReportAction = Schemas['ResolveReportDto']['action'];

/**
 * How a report can be resolved. Only an open one can (the API answers 409
 * otherwise), and content that is gone can no longer be hidden.
 */
export function reportActions(
  status: ReportStatus,
  moderation: Moderation,
): ReportAction[] {
  if (status !== 'open') return [];
  return moderation ? ['dismiss', 'hide', 'delete'] : ['dismiss', 'delete'];
}

export type ContentAction = 'show' | 'hide' | 'delete';

/** What can be done to the content itself, whatever the report's status. */
export function contentActions(moderation: Moderation): ContentAction[] {
  if (!moderation) return [];
  return [moderation === 'hidden' ? 'show' : 'hide', 'delete'];
}

/** Who resolved a report. The API gives only an id, so nobody else is named. */
export function resolverText(
  resolvedBy: string | undefined,
  myId: string,
): string {
  return resolvedBy === myId ? 'you' : 'an admin';
}

/**
 * The public page of a post or an itinerary, or `null` when it would answer
 * 404: the API shows hidden content, a draft and a private itinerary to their
 * author only, and an admin is not the author.
 */
export function contentHref(content: {
  type: ReportTargetType;
  id: string;
  moderation: AdminContent['moderation'];
  post?: Pick<Schemas['PostResponseDto'], 'status'>;
  itinerary?: Pick<Schemas['ItineraryDetailResponseDto'], 'visibility'>;
}): string | null {
  if (content.moderation !== 'visible') return null;
  const id = encodeURIComponent(content.id);
  if (content.post?.status === 'published') return `/blog/${id}`;
  if (content.itinerary?.visibility === 'public') return `/itineraries/${id}`;
  return null;
}

/** The start of a long text, cut between two words. */
export function excerptOf(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > 0 ? space : max).trimEnd()}…`;
}

const OBJECT_ID = /^[0-9a-f]{24}$/i;

/**
 * One report by its id, or `null`. The API has no route for a single report,
 * so this reads the list page by page. The open ones come first: that is where
 * most links lead, and a report resolved meanwhile is then still found in the
 * lists after it.
 */
export async function findReport(
  id: string,
  load: (status: ReportStatus, page: number) => Promise<Paginated<AdminReport>>,
): Promise<AdminReport | null> {
  if (!OBJECT_ID.test(id)) return null;

  async function search(status: ReportStatus): Promise<AdminReport | null> {
    for (let page = 1; ; page += 1) {
      const { items, meta } = await load(status, page);
      const found = items.find((report) => report.id === id);
      if (found) return found;
      if (page >= meta.totalPages) return null;
    }
  }

  const open = await search('open');
  if (open) return open;
  const resolved = await Promise.all(
    REPORT_STATUSES.filter(({ value }) => value !== 'open').map(({ value }) =>
      search(value),
    ),
  );
  return resolved.find((report) => report !== null) ?? null;
}
