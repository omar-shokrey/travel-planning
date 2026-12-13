/** The httpOnly cookie of the API that holds the access token (ACC-19). */
export const ACCESS_COOKIE = 'access_token';

/**
 * The page that was asked for, with its query. `proxy.ts` sets it, because a
 * layout is not told which of its pages is shown.
 */
export const REQUEST_PATH_HEADER = 'x-request-path';
