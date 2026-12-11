import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Role, User } from '@/lib/api/types';
import { ACCESS_COOKIE } from './access-cookie';
import { loginPath } from './next-path';
import { can } from './roles';

/** The logged-in user or `null`. A layout and its page share one API call. */
export const getUser = cache(async (): Promise<User | null> => {
  if (!(await cookies()).has(ACCESS_COOKIE)) return null;
  const api = await apiServer();
  try {
    const { data } = await api.get<User>('/auth/me');
    return data;
  } catch (error) {
    const { status } = toApiError(error);
    if (status === 401) return null;
    if (status === 403) redirect('/login?reason=suspended');
    throw error;
  }
});

/**
 * For every page that needs a login. `path` is the page itself: the login page
 * first tries to renew the session and then comes back to it.
 */
export async function requireUser(path: string): Promise<User> {
  const user = await getUser();
  if (!user) redirect(loginPath(path));
  if (user.mustChangePassword) redirect('/change-password');
  return user;
}

/** For the console pages. The API checks the role again on every request. */
export async function requireRole(role: Role, path: string): Promise<User> {
  const user = await requireUser(path);
  if (!can(user, role)) redirect('/unauthorized');
  return user;
}
