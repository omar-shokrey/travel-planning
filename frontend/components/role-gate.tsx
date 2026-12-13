'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/context/auth-provider';
import type { Role } from '@/lib/api/types';
import { can } from '@/lib/auth/roles';

/**
 * Shows `children` only to these roles, for example a "Report" button to
 * registered users. It only hides: the API refuses the action as well.
 */
export function RoleGate({
  roles,
  children,
}: {
  roles: Role[];
  children: ReactNode;
}) {
  const { user } = useAuth();
  return can(user, ...roles) ? children : null;
}
