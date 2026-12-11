import type { Metadata } from 'next';
import { LinkButton } from '@/components/ui/link-button';
import { StatusPage } from '@/components/ui/status-page';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <StatusPage
      title="Page not found"
      description="The address may be wrong, or the page was removed."
      actions={<LinkButton href="/">Go to the home page</LinkButton>}
    />
  );
}
