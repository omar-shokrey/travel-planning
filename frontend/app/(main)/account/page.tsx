import type { Metadata } from 'next';
import { AccountContent } from './_components/account-content';

export const metadata: Metadata = { title: 'Account settings' };

/**
 * ACC-09 (profile and currency), ACC-12 (deactivate), ACC-08 (password).
 * The user is loaded in the browser by `AccountContent`; `proxy.ts` still
 * sends a visitor without a login cookie to the login page.
 */
export default function AccountPage() {
  return <AccountContent />;
}
