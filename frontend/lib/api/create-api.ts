import axios, { isAxiosError, type AxiosRequestConfig } from 'axios';
import { API_TIMEOUT_MS, API_URL } from '../api-url.ts';
import { toApiError } from './api-error.ts';
import type { Schemas, User } from './types.ts';

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * For a request the person did not ask for, such as the unread count. When
     * the session is over it does not send them to the login page.
     */
    background?: boolean;
  }
}

/**
 * What happened to the session:
 * - `expired`: the person must log in again to go on.
 * - `guest`: it is over, but nothing they asked for needs it.
 * - `suspended`: the account is suspended.
 * - `password-change`: the temporary password must be changed first.
 */
export type SessionEvent =
  'expired' | 'guest' | 'suspended' | 'password-change';

/**
 * The API as the browser uses it. The cookies are httpOnly: the browser sends
 * them and no code here can read them (ACC-19).
 */
export function createApi(options: Pick<AxiosRequestConfig, 'adapter'> = {}) {
  const config = {
    ...options,
    baseURL: API_URL,
    withCredentials: true,
    timeout: API_TIMEOUT_MS,
  };

  /** For the login routes and for the one retry. It never retries anything. */
  const plain = axios.create(config);
  plain.interceptors.response.use(undefined, (error: unknown) =>
    Promise.reject(toApiError(error)),
  );

  /** For all other routes. */
  const http = axios.create(config);

  let listener: (event: SessionEvent) => void = () => undefined;
  let refreshing: Promise<User> | null = null;
  let loading: Promise<User | null> | null = null;

  /**
   * New cookies for an expired access token. A refresh token works once, so
   * requests that fail together share one refresh, and the lock makes another
   * tab wait and then use the new cookie.
   */
  function refresh(): Promise<User> {
    refreshing ??= withLock(async () => {
      const { data } = await plain.post<User>('/auth/refresh');
      return data;
    }).finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  /** Clears the cookies too; with them every page would end here again. */
  async function endSuspended(): Promise<void> {
    await plain.post('/auth/logout').catch(() => undefined);
    listener('suspended');
  }

  /**
   * The API has no error codes, and a message is not a safe thing to compare.
   * So after a 403 the account itself tells the reason.
   */
  async function explainForbidden(): Promise<void> {
    try {
      const { data } = await plain.get<User>('/auth/me');
      if (data.mustChangePassword) listener('password-change');
    } catch (error) {
      if (toApiError(error).status === 403) await endSuspended();
    }
  }

  http.interceptors.response.use(undefined, async (error: unknown) => {
    let failure = toApiError(error);
    const background = isAxiosError(error) && error.config?.background;
    const ended = background ? 'guest' : 'expired';

    if (failure.status === 401 && isAxiosError(error) && error.config) {
      try {
        await refresh();
      } catch (refreshError) {
        failure = toApiError(refreshError);
        if (failure.status === 401) listener(ended);
        if (failure.status === 403) await endSuspended();
        throw failure;
      }
      try {
        return await plain.request(error.config);
      } catch (retryError) {
        failure = toApiError(retryError);
        if (failure.status === 401) listener(ended);
      }
    }

    if (failure.status === 403) await explainForbidden();
    throw failure;
  });

  /** Who is logged in, or `null`. An expired access token is renewed first. */
  async function loadUser(): Promise<User | null> {
    try {
      const { data } = await plain
        .get<User>('/auth/me')
        .catch(async (error: unknown) => {
          if (toApiError(error).status !== 401) throw error;
          return { data: await refresh() };
        });
      return data;
    } catch (error) {
      const { status } = toApiError(error);
      if (status === 403) await endSuspended();
      if (status === 401 || status === 403) return null;
      throw error;
    }
  }

  return {
    http,
    auth: {
      /** Calls at the same time share one answer. */
      load(): Promise<User | null> {
        loading ??= loadUser().finally(() => {
          loading = null;
        });
        return loading;
      },
      async login(body: Schemas['LoginDto']): Promise<User> {
        const { data } = await plain.post<User>('/auth/login', body);
        return data;
      },
      async register(body: Schemas['RegisterDto']): Promise<User> {
        const { data } = await plain.post<User>('/auth/register', body);
        return data;
      },
      async logout(): Promise<void> {
        await plain.post('/auth/logout');
      },
    },
    /** One listener at a time: the auth context. Returns how to stop. */
    onSessionEvent(next: (event: SessionEvent) => void): () => void {
      listener = next;
      return () => {
        listener = () => undefined;
      };
    },
  };
}

async function withLock<T>(run: () => Promise<T>): Promise<T> {
  // Browsers offer locks only on https and localhost.
  const locks = globalThis.navigator?.locks as LockManager | undefined;
  if (!locks) return run();
  return await locks.request('auth-refresh', run);
}
