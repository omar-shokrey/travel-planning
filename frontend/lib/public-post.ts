import type { AxiosInstance } from 'axios';
import { toApiError } from './api/api-error.ts';

/**
 * Whether `/blog/<id>` opens. The API does not tell an author that an admin hid
 * their post (GEN-10), but a published post without a public page is a hidden
 * one. Only a 404 says so: after any other failure the page is assumed to open,
 * because an extra check must not turn a saved post into an error.
 */
export async function hasPublicPage(
  api: Pick<AxiosInstance, 'get'>,
  id: string,
): Promise<boolean> {
  try {
    await api.get(`/posts/${encodeURIComponent(id)}`, {
      params: { commentsLimit: 1 },
    });
    return true;
  } catch (error) {
    return toApiError(error).status !== 404;
  }
}
