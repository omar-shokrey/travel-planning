'use client';

import { AccountActions } from '@/components/ui/account-actions';
import { useToast } from '@/components/ui/toast';

const DEMO_USER = {
  name: 'Sample User',
  email: 'sample.user@example.com',
  preferredCurrency: 'EUR',
};

/** The account side of a header with made-up data. */
export function DemoAccount() {
  const toast = useToast();

  return (
    <AccountActions
      user={DEMO_USER}
      links={[
        { href: '/trips', label: 'Trips' },
        { href: '/favourites', label: 'Saved hotels' },
        { href: '/account', label: 'Account settings' },
      ]}
      unreadCount={3}
      onLogout={() => toast('You are logged out')}
    />
  );
}

export function DemoGuest() {
  return (
    <AccountActions
      user={null}
      links={[]}
      unreadCount={0}
      onLogout={() => undefined}
    />
  );
}
