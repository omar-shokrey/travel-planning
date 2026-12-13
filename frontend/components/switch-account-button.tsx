'use client';

import { useLogout } from '@/lib/use-logout';
import { Button } from './ui/button';

/** Logs out first: the login page sends someone with a session away. */
export function SwitchAccountButton() {
  const logout = useLogout('/login');

  return (
    <Button variant="secondary" onClick={() => void logout()}>
      Log in with another account
    </Button>
  );
}
