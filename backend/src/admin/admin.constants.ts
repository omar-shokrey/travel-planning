import type { ProviderType } from '../common/enums/provider-type.enum';

/** The answer when an admin route names an account that does not exist. */
export const ACCOUNT_NOT_FOUND_MESSAGE = 'Account not found';

/**
 * The answer when an admin tries to reset the password of an administrator
 * (ACC-07a). The requirement covers users and moderators only; admin accounts
 * are seeded and managed outside the API.
 */
export const ADMIN_PASSWORD_RESET_FORBIDDEN_MESSAGE =
  'The password of an administrator cannot be reset here';

/**
 * The longest search text of the account list (ACC-14). A name has at most
 * 100 characters (`USER_NAME_MAX_LENGTH`); an email can be longer, so 254, the
 * longest email address.
 */
export const ACCOUNT_SEARCH_MAX_LENGTH = 254;

/**
 * The answer when the provider of a new moderator does not exist (ACC-13),
 * by provider type. It is a 400 on `providerId`, because the id is part of
 * the body the admin sent.
 */
export const PROVIDER_NOT_FOUND_MESSAGE = {
  airline: 'providerId must be the id of an existing airline',
  hotel: 'providerId must be the id of an existing hotel',
} as const;

/** ACC-16: suspending an account that is already suspended. */
export const ACCOUNT_ALREADY_SUSPENDED_MESSAGE =
  'The account is already suspended';

/** ACC-16: reactivating an account that is not suspended. */
export const ACCOUNT_NOT_SUSPENDED_MESSAGE = 'The account is not suspended';

/**
 * ACC-16: a deactivated account was closed by its owner (ACC-12). It is not
 * suspended or reactivated by an admin.
 */
export const ACCOUNT_DEACTIVATED_MESSAGE =
  'A deactivated account cannot be suspended or reactivated';

/** ACC-16: the status of an administrator is not changed here. */
export const ADMIN_STATUS_FORBIDDEN_MESSAGE =
  'An administrator account cannot be suspended or reactivated';

/**
 * ACC-16 / GEN-01: the in-app notification of a suspended account, user or
 * moderator (ACC-15). The account cannot log in while suspended, so it is
 * read after the reactivation.
 */
export const ACCOUNT_SUSPENDED_NOTIFICATION =
  'Your account was suspended by an administrator.';

/** ACC-16: another request changed the status between the check and the update. */
export const ACCOUNT_STATUS_CHANGED_MESSAGE =
  'The account status was changed by another request. Reload it and try again';

/** ACC-15: `:type` of the provider routes is not `hotel` or `airline`. */
export const PROVIDER_TYPE_MESSAGE = 'type must be one of: hotel, airline';

/**
 * The longest search text of the provider list (ACC-15): the longest name an
 * airline or a hotel can have. An airline code is shorter.
 */
export const PROVIDER_SEARCH_MAX_LENGTH = 100;

/** ACC-15: `active` of the provider list is not `true` or `false`. */
export const PROVIDER_ACTIVE_MESSAGE = 'active must be true or false';

/** ACC-15: deactivating a hotel or airline that is already deactivated. */
export const PROVIDER_ALREADY_DEACTIVATED_MESSAGE =
  'The provider is already deactivated';

/** ACC-15: reactivating a hotel or airline that is active. */
export const PROVIDER_NOT_DEACTIVATED_MESSAGE =
  'The provider is not deactivated';

/** ACC-15: another request changed the provider between the check and the update. */
export const PROVIDER_STATUS_CHANGED_MESSAGE =
  'The provider status was changed by another request. Reload it and try again';

/**
 * ACC-15: the in-app notification the moderators of a deactivated hotel or
 * airline get. It describes the deactivation only, so it stays true when the
 * provider is reactivated before it is read, and it promises no later notice.
 */
export function providerDeactivatedNotification(
  type: ProviderType,
  name: string,
): string {
  return `Your ${type} "${name}" was deactivated by an administrator. While it is deactivated, it is hidden from search and cannot be booked. Existing confirmed bookings remain valid.`;
}

/**
 * ACC-15: the in-app notification the travellers get when a hotel or airline
 * they hold a confirmed, not yet over booking with is deactivated. Like the
 * moderators' notice, it describes the deactivation only, so it stays true
 * when the provider is reactivated before it is read, and it promises no
 * later notice. No link: one traveller may hold several bookings.
 */
export function providerDeactivatedTravellerNotification(
  type: ProviderType,
  name: string,
): string {
  return `The ${type} "${name}" was deactivated by an administrator. Your confirmed booking with it remains valid and nothing is cancelled or refunded.`;
}
