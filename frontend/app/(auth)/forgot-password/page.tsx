import type { Metadata } from 'next';
import { ForgotPasswordForm } from './_components/forgot-password-form';

export const metadata: Metadata = { title: 'Forgot your password' };

/** ACC-07: asks for a reset link by email. */
export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
