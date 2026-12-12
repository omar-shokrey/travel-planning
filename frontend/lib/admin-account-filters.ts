import type { Role, Schemas } from './api/types.ts';

export type AccountStatus = Schemas['UserStatus'];

/** The longest search the API accepts (ACCOUNT_SEARCH_MAX_LENGTH). */
export const ACCOUNT_SEARCH_MAX_LENGTH = 254;

/** The filters of `/admin/accounts` (ACC-14), as the API names them. */
export interface AdminAccountFilters {
  /** Part of the name or the email, trimmed. */
  search: string;
  role: Role | '';
  status: AccountStatus | '';
}

/** `Record` makes this complete: a new role from the API fails the type check. */
export const ROLE_LABELS: Record<Role, string> = {
  user: 'Registered user',
  airline_moderator: 'Airline moderator',
  hotel_moderator: 'Hotel moderator',
  admin: 'Administrator',
};

export const ACCOUNT_ROLES = Object.entries(ROLE_LABELS).map(
  ([value, label]) => ({ value: value as Role, label }),
);

export const ACCOUNT_STATUSES: { value: AccountStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'deactivated', label: 'Deactivated' },
];

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/**
 * Reads the address of `/admin/accounts`. A role or status the API does not
 * know is dropped. The search is kept as typed (trimmed): the API checks it
 * and its message is shown next to the field.
 */
export function readAdminAccountFilters(query: Query): {
  filters: AdminAccountFilters;
  page: number;
} {
  const role = one(query.role);
  const status = one(query.status);
  const page = Number(one(query.page));
  return {
    filters: {
      search: one(query.search),
      role: ACCOUNT_ROLES.find(({ value }) => value === role)?.value ?? '',
      status:
        ACCOUNT_STATUSES.find(({ value }) => value === status)?.value ?? '',
    },
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The filters that are set, without the empty ones. */
export function adminAccountParams(
  filters: AdminAccountFilters,
  page = 1,
): Record<string, string | number> {
  const params: Record<string, string | number> = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value),
  );
  if (page > 1) params.page = page;
  return params;
}

/** The address of a page of the list, with its filters, so it can be shared. */
export function adminAccountsHref(
  filters: AdminAccountFilters,
  page = 1,
): string {
  const search = new URLSearchParams(
    Object.entries(adminAccountParams(filters, page)).map(([key, value]) => [
      key,
      String(value),
    ]),
  ).toString();
  return search ? `/admin/accounts?${search}` : '/admin/accounts';
}

/** True when at least one filter is set. */
export function hasAccountFilters(filters: AdminAccountFilters): boolean {
  return Object.values(filters).some(Boolean);
}
