import type { AxiosInstance } from 'axios';
import { toApiError } from '@/lib/api/api-error';

/** `null` for a record that does not exist (404). Other errors are thrown. */
export async function getOrNull<T>(
  api: AxiosInstance,
  path: string,
): Promise<T | null> {
  try {
    return (await api.get<T>(path)).data;
  } catch (error) {
    if (toApiError(error).status === 404) return null;
    throw error;
  }
}
