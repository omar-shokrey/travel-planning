import type { User } from '../api/types.ts';
import { ROLE_HOME } from './roles.ts';

/** Any host: it only shows if a path leads to another one. */
const HERE = 'http://here.invalid';

/**
 * The `?next=` of the login page, or `undefined` when it is not a page of this
 * site. Without this check, a link to our login page could send someone to a
 * copy of the site after the login. `URL` reads the path as a browser does, so
 * tricks such as "/\evil.com" are found too.
 */
export function safeNextPath(next: unknown): string | undefined {
  if (typeof next !== 'string' || !next.startsWith('/')) return undefined;
  if (next.startsWith('//') || !URL.canParse(next, HERE)) return undefined;
  const { origin, pathname, search, hash } = new URL(next, HERE);
  // "/x/..//evil.com" is on this site, but its path starts with "//".
  if (origin !== HERE || pathname.startsWith('//')) return undefined;
  return pathname === '/login' ? undefined : pathname + search + hash;
}

/** The login page that comes back to `path` afterwards. */
export function loginPath(path: string): string {
  return `/login?next=${encodeURIComponent(path)}`;
}

/** Where to go after a login: a temporary password comes before everything. */
export function pathAfterLogin(
  user: Pick<User, 'role' | 'mustChangePassword'>,
  next?: string,
): string {
  if (user.mustChangePassword) return '/change-password';
  return next ?? ROLE_HOME[user.role];
}
