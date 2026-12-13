import type { Metadata } from 'next';
import { SwitchAccountButton } from '@/components/switch-account-button';
import { LinkButton } from '@/components/ui/link-button';
import { StatusPage } from '@/components/ui/status-page';
import closedDoor from '@/public/images/errors/unauthorized.webp';

export const metadata: Metadata = { title: 'No access' };

/** Where a page sends someone who is logged in with another role (GEN-13). */
export default function UnauthorizedPage() {
  return (
    <StatusPage
      image={closedDoor}
      title="You do not have access to this page"
      description="Your account does not have the role this page needs."
      actions={
        <>
          <SwitchAccountButton />
          <LinkButton href="/">Go to the home page</LinkButton>
        </>
      }
    />
  );
}
