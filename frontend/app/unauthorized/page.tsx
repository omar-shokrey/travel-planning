import type { Metadata } from 'next';
import { LinkButton } from '@/components/ui/link-button';
import { StatusPage } from '@/components/ui/status-page';

export const metadata: Metadata = { title: 'No access' };

/** Where a page sends someone who is logged in with another role (GEN-13). */
export default function UnauthorizedPage() {
  return (
    <StatusPage
      title="You do not have access to this page"
      description="Your account does not have the role this page needs. You can log in with another account."
      actions={
        <>
          <LinkButton href="/login" variant="secondary">
            Log in
          </LinkButton>
          <LinkButton href="/">Go to the home page</LinkButton>
        </>
      }
    />
  );
}
