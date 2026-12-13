import axios, { type AxiosInstance } from 'axios';
import { cookies } from 'next/headers';
import { API_TIMEOUT_MS, API_URL } from '@/lib/api-url';
import { toApiError } from './api-error';

/**
 * The API for Server Components: `const api = await apiServer()`. They run on
 * our server, where no browser adds the cookies, so the cookies of the request
 * are passed on. A page that uses it is rendered for each request. A failed
 * call throws an `ApiError`.
 */
export async function apiServer(): Promise<AxiosInstance> {
  const api = axios.create({
    baseURL: API_URL,
    timeout: API_TIMEOUT_MS,
    headers: { Cookie: (await cookies()).toString() },
  });
  api.interceptors.response.use(undefined, (error: unknown) =>
    Promise.reject(toApiError(error)),
  );
  return api;
}
