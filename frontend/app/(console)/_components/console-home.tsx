import type { Role } from '@/lib/api/types';
import { ROLE_HOME } from '@/lib/auth/roles';
import { requireRole } from '@/lib/auth/server';

/**
 * The first page of a console (ACC-04), until its real page is built.
 * It checks the role itself: a layout is not rendered again when someone moves
 * between its pages.
 */
export async function ConsoleHome({ role }: { role: Role }) {
  const user = await requireRole(role, ROLE_HOME[role]);

  return (
    <>
      <h1 className="text-page-title">Welcome, {user.name}</h1>
      <p className="mt-2 text-text-2">
        Choose a page from the menu to start working.
      </p>
    </>
  );
}
