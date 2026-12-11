'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/auth-provider';
import { api } from '@/lib/api/client';
import type { Role, Schemas } from '@/lib/api/types';
import { ROLE_HOME } from '@/lib/auth/roles';
import { UNREAD_CHANGED } from '@/lib/unread-changed';
import { useLogout } from '@/lib/use-logout';
import { AccountActions } from './ui/account-actions';
import type { NavItem } from './ui/nav-links';
import { Skeleton } from './ui/skeleton';

const ACCOUNT: NavItem = { href: '/account', label: 'Account settings' };

const LINKS: Record<Role, NavItem[]> = {
  user: [
    { href: '/trips', label: 'Trips' },
    { href: '/itineraries/mine', label: 'My itineraries' },
    { href: '/blog/mine', label: 'My posts' },
    { href: '/favourites', label: 'Favourites' },
    ACCOUNT,
  ],
  admin: [{ href: ROLE_HOME.admin, label: 'Admin console' }, ACCOUNT],
  airline_moderator: [
    { href: ROLE_HOME.airline_moderator, label: 'Airline console' },
    ACCOUNT,
  ],
  hotel_moderator: [
    { href: ROLE_HOME.hotel_moderator, label: 'Hotel console' },
    ACCOUNT,
  ],
};

/** The account side of the headers, for whoever is logged in. */
export function HeaderAccount() {
  const { user, loading } = useAuth();
  const logout = useLogout('/');
  const unreadCount = useUnreadCount(
    user && !user.mustChangePassword ? user.id : null,
  );

  if (loading) return <Skeleton className="h-11 w-24" />;

  return (
    <AccountActions
      user={user}
      links={user ? LINKS[user.role] : []}
      unreadCount={unreadCount}
      onLogout={() => void logout()}
    />
  );
}

/**
 * The unread notifications (GEN-01), read again on each page and right after
 * a notification is marked as read. There is no timer on purpose: it would
 * keep an abandoned session alive (ACC-06).
 */
function useUnreadCount(userId: string | null): number {
  const pathname = usePathname();
  const [unread, setUnread] = useState({ userId, count: 0 });
  const [marks, setMarks] = useState(0);

  useEffect(() => {
    const onChange = () => setMarks((count) => count + 1);
    window.addEventListener(UNREAD_CHANGED, onChange);
    return () => window.removeEventListener(UNREAD_CHANGED, onChange);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    api
      .get<Schemas['UnreadCountResponseDto']>('/notifications/unread-count', {
        background: true,
      })
      .then(({ data }) => {
        if (current) setUnread({ userId, count: data.count });
      })
      // The number is an extra: without it the bell still works.
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [userId, pathname, marks]);

  return unread.userId === userId ? unread.count : 0;
}
