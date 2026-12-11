/** Base address of the API, with the `/api` prefix. */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

/**
 * How long a call waits for the API. Without a limit, an API that accepts a
 * call and never answers would keep a page, or the refresh lock that all tabs
 * share, waiting for ever. A slow call, such as an upload, sets its own.
 */
export const API_TIMEOUT_MS = 15_000;

/**
 * The full address of an uploaded image (GEN-08). The API returns only the
 * path, such as `/api/uploads/3f2a.jpg`, because it does not know its own host.
 */
export function imageUrl(path: string): string {
  return new URL(path, API_URL).href;
}
