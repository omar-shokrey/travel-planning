import type { Metadata } from 'next';
import { safeNextPath } from '@/lib/auth/next-path';
import { LoginForm } from './_components/login-form';

export const metadata: Metadata = { title: 'Log in' };

/** ACC-04. `?next=` is the page to open after the login. */
export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next, reason } = await searchParams;

  return (
    <LoginForm next={safeNextPath(next)} suspended={reason === 'suspended'} />
  );
}
