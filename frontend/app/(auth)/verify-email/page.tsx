import type { Metadata } from 'next';
import { linkToken } from '@/lib/auth/email-link';
import { VerifyEmail } from './_components/verify-email';

export const metadata: Metadata = { title: 'Confirm your email' };

/**
 * ACC-02: the page of the link in the verification email. Without a token it
 * sends a new link to the logged-in user.
 */
export default async function VerifyEmailPage({
  searchParams,
}: PageProps<'/verify-email'>) {
  const { token } = await searchParams;
  return <VerifyEmail token={linkToken(token)} />;
}
