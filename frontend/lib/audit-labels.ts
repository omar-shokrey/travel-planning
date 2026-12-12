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

/**
 * The console pages that can open a record by its id. None can yet:
 * - `user`: the search of `/admin/accounts` matches names and emails, not ids;
 * - `report`: `/admin/reports/[id]` does not exist yet (#314).
 * Add a type here once its page works, and its target becomes a link.
 */
const TARGET_PAGES: Partial<Record<AuditTargetType, (id: string) => string>> =
  {};

/** The page of the record an action touched, or `null` when none opens it. */
export function auditTargetHref(
  type: AuditTargetType,
  id: string,
): string | null {
  return TARGET_PAGES[type]?.(id) ?? null;
}
