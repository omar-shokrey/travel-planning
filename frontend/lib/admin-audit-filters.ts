import {
  AUDIT_ACTION_LABELS,
  AUDIT_TARGET_LABELS,
  type AuditAction,
  type AuditTargetType,
} from './audit-labels.ts';

/** The filters of `/admin/audit-logs` (GEN-07), as the API names them. */
export interface AdminAuditFilters {
  action: AuditAction | '';
  targetType: AuditTargetType | '';
  targetId: string;
  adminId: string;
}

export const AUDIT_ACTIONS = Object.entries(AUDIT_ACTION_LABELS).map(
  ([value, label]) => ({ value: value as AuditAction, label }),
);

export const AUDIT_TARGET_TYPES = Object.entries(AUDIT_TARGET_LABELS).map(
  ([value, label]) => ({ value: value as AuditTargetType, label }),
);

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/**
 * Reads the address of `/admin/audit-logs`. An action or target type the API
 * does not know is dropped. The ids are kept as typed: the API checks them and
 * the page shows its message.
 */
export function readAdminAuditFilters(query: Query): {
  filters: AdminAuditFilters;
  page: number;
} {
  const action = one(query.action);
  const targetType = one(query.targetType);
  const page = Number(one(query.page));
  return {
    filters: {
      action: AUDIT_ACTIONS.find(({ value }) => value === action)?.value ?? '',
      targetType:
        AUDIT_TARGET_TYPES.find(({ value }) => value === targetType)?.value ??
        '',
      targetId: one(query.targetId),
      adminId: one(query.adminId),
    },
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The filters that are set, without the empty ones (the API refuses those). */
export function adminAuditParams(
  filters: AdminAuditFilters,
  page = 1,
): Record<string, string | number> {
  const params: Record<string, string | number> = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value),
  );
  if (page > 1) params.page = page;
  return params;
}

/** The address of a page of the log, with its filters, so it can be shared. */
export function adminAuditHref(filters: AdminAuditFilters, page = 1): string {
  const search = new URLSearchParams(
    Object.entries(adminAuditParams(filters, page)).map(([key, value]) => [
      key,
      String(value),
    ]),
  ).toString();
  return search ? `/admin/audit-logs?${search}` : '/admin/audit-logs';
}

/** True when at least one filter is set. */
export function hasAuditFilters(filters: AdminAuditFilters): boolean {
  return Object.values(filters).some(Boolean);
}
