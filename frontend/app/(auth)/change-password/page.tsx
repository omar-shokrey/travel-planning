import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { loginPath } from '@/lib/auth/next-path';
import { getUser } from '@/lib/auth/server';
import { ChangePasswordForm } from './_components/change-password-form';

export const metadata: Metadata = { title: 'Change password' };

/**
 * ACC-08. `getUser()` and not `requireUser()`: that one sends a temporary
 * password to this page, which would never end.
 */
export default async function ChangePasswordPage() {
  const user = await getUser();
  if (!user) redirect(loginPath('/change-password'));

  return <ChangePasswordForm temporary={user.mustChangePassword} />;
}
