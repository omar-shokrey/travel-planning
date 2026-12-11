import { AccountActions } from './ui/account-actions';

/**
 * The account side of the headers.
 * TODO: read the user from `useAuth()` when the auth context exists.
 */
export function HeaderAccount() {
  return <AccountActions user={null} links={[]} unreadCount={0} />;
}
