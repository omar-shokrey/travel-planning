import type { ApiError } from '../api/api-error.ts';

/** The `token` of a link we emailed, or `undefined` when it was cut off. */
export function linkToken(
  value: string | string[] | undefined,
): string | undefined {
  const token = (Array.isArray(value) ? value[0] : value)?.trim();
  return token || undefined;
}

/**
 * Whether the API refused the link itself: it is unknown, expired, used or
 * replaced. A wrong new password is also a 400, but then the link still works.
 */
export function linkRefused(
  error: Pick<ApiError, 'status' | 'fieldErrors'>,
): boolean {
  return error.status === 400 && !error.fieldErrors.newPassword;
}
