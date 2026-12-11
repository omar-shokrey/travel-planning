import type { ReactNode } from 'react';
import { HeaderAccount } from '@/components/header-account';
import { ConsoleShell } from '@/components/ui/console-shell';
import type { NavItem } from '@/components/ui/nav-links';
import type { Role } from '@/lib/api/types';
import { ROLE_HOME } from '@/lib/auth/roles';
import { requestPath, requireRole } from '@/lib/auth/server';

type ConsoleRole = Exclude<Role, 'user'>;

const CONSOLES: Record<ConsoleRole, { title: string; links: NavItem[] }> = {
  airline_moderator: {
    title: 'Airline console',
    links: [
      { href: '/airline', label: 'Airline' },
      { href: '/airline/flights', label: 'Flights' },
    ],
  },
  hotel_moderator: {
    title: 'Hotel console',
    links: [
      { href: '/hotel', label: 'Hotel' },
      { href: '/hotel/rooms', label: 'Rooms' },
      { href: '/hotel/reservations', label: 'Reservations' },
      { href: '/hotel/reviews', label: 'Reviews' },
    ],
  },
  admin: {
    title: 'Admin console',
    links: [
      { href: '/admin', label: 'Overview' },
      { href: '/admin/accounts', label: 'Accounts' },
      { href: '/admin/providers', label: 'Providers' },
      { href: '/admin/bookings', label: 'Bookings' },
      { href: '/admin/reports', label: 'Reports' },
      { href: '/admin/audit-logs', label: 'Audit log' },
      { href: '/admin/analytics', label: 'Analytics' },
    ],
  },
};

/** The console of one role. Anyone else is sent away before it is rendered. */
export async function ConsoleFrame({
  role,
  children,
}: {
  role: ConsoleRole;
  children: ReactNode;
}) {
  await requireRole(role, await requestPath(ROLE_HOME[role]));

  return (
    <ConsoleShell {...CONSOLES[role]} actions={<HeaderAccount />}>
      {children}
    </ConsoleShell>
  );
}
