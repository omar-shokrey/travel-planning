/** Base address of the API, with the `/api` prefix. */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

/**
 * The full address of an uploaded image (GEN-08). The API returns only the
 * path, such as `/api/uploads/3f2a.jpg`, because it does not know its own host.
 */
export function imageUrl(path: string): string {
  return new URL(path, API_URL).href;
}
