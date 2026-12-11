import { createApi } from './create-api.ts';

const browserApi = createApi();

/**
 * The API for Client Components: `const { data } = await api.get<...>('/trips')`.
 * A failed call throws an `ApiError`. Server Components use `apiServer()`.
 */
export const api = browserApi.http;

/** For the auth context only. Everything else uses `useAuth()`. */
export const { auth, onSessionEvent } = browserApi;
