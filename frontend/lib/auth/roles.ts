import type { Role, User } from '../api/types.ts';

/** True when the user has one of the roles. A guest has none. */
export function can(user: Pick<User, 'role'> | null, ...roles: Role[]) {
  return user !== null && roles.includes(user.role);
}

/** Where each role lands after a login (ACC-04). */
export const ROLE_HOME: Record<Role, string> = {
  user: '/',
  admin: '/admin',
  airline_moderator: '/airline',
  hotel_moderator: '/hotel',
};
