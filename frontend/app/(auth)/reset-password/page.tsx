import type { Metadata } from 'next';
import { linkToken } from '@/lib/auth/email-link';
import { ResetPasswordForm } from './_components/reset-password-form';

export const metadata: Metadata = { title: 'Choose a new password' };

/** ACC-07: the page of the link in the reset email. */
export default async function ResetPasswordPage({
  searchParams,
}: PageProps<'/reset-password'>) {
  const { token } = await searchParams;
  return <ResetPasswordForm token={linkToken(token)} />;
}
