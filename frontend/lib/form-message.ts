import type { ApiError } from './api/api-error.ts';

/**
 * The message for the whole form, or `undefined`. A field error shows next to
 * its field, so it is left out here, unless the form has no such field: then it
 * would be shown nowhere.
 */
export function formMessage(
  error: ApiError | undefined,
  hasField: (name: string) => boolean,
): string | undefined {
  if (!error) return undefined;
  const fields = Object.entries(error.fieldErrors);
  if (fields.length === 0) return error.message;
  const unshown = fields.filter(([name]) => !hasField(name));
  if (unshown.length === 0) return undefined;
  return unshown.map(([, message]) => message).join('. ');
}
