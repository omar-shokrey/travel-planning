import type { Schemas } from './api/types.ts';

export type AuditAction = Schemas['AuditAction'];
export type AuditTargetType = Schemas['AuditTargetType'];

/**
 * What the admin did, in words (GEN-07). `Record` makes both maps complete: a
 * new value from the API fails the type check.
 */
export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  reset_password: 'Reset a password',
  create_moderator: 'Created a moderator',
  suspend_user: 'Suspended an account',
  reactivate_user: 'Reactivated an account',
  deactivate_provider: 'Deactivated a provider',
  reactivate_provider: 'Reactivated a provider',
  dismiss_report: 'Dismissed a report',
  hide_content: 'Hid content',
  show_content: 'Made content visible again',
  delete_content: 'Deleted content',
};

/** The kind of record the action touched. A `user` is any account. */
export const AUDIT_TARGET_LABELS: Record<AuditTargetType, string> = {
  user: 'Account',
  airline: 'Airline',
  hotel: 'Hotel',
  report: 'Report',
  post: 'Blog post',
  comment: 'Comment',
  review: 'Review',
  itinerary: 'Itinerary',
};

interface TargetPage {
  href: (id: string) => string;
  /** The actions after which the page answers 404, so they get no link. */
  closedBy: readonly AuditAction[];
}

/**
 * The pages that open a record by its id. The other types have none yet:
 * - `user`: the search of `/admin/accounts` matches names and emails, not ids;
 * - `airline`: no page shows one airline;
 * - `comment` and `review`: they show on the page of their post or hotel, and
 *   the record does not say which one.
 * Add a type here once its page works, and its target becomes a link.
 */
const TARGET_PAGES: Partial<Record<AuditTargetType, TargetPage>> = {
  post: {
    href: (id) => `/blog/${encodeURIComponent(id)}`,
    closedBy: ['hide_content', 'delete_content'],
  },
  itinerary: {
    href: (id) => `/itineraries/${encodeURIComponent(id)}`,
    closedBy: ['hide_content', 'delete_content'],
  },
  hotel: {
    href: (id) => `/hotels/${encodeURIComponent(id)}`,
    closedBy: ['deactivate_provider'],
  },
  // A report stays as history, so no action closes its page.
  report: {
    href: (id) => `/admin/reports/${encodeURIComponent(id)}`,
    closedBy: [],
  },
};

/**
 * The page of the record an action touched, or `null` when none opens it or
 * the action itself closed it. A later change can still make a linked page
 * answer 404, for example a post that was hidden after it was shown again: the
 * record says what happened then, not how the target is now.
 */
export function auditTargetHref(
  action: AuditAction,
  type: AuditTargetType,
  id: string,
): string | null {
  const page = TARGET_PAGES[type];
  return page && !page.closedBy.includes(action) ? page.href(id) : null;
}
