import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ConsoleShell } from '@/components/ui/console-shell';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { DemoAccount } from '../_components/demo-account';

export const metadata: Metadata = { title: 'Console layout' };

/** The console frame on its own page, because it fills the whole screen. */
export default function ConsoleDemoPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return (
    <ConsoleShell
      title="Airline console"
      links={[
        { href: '/ui-kit', label: 'UI kit' },
        { href: '/ui-kit/console', label: 'Flights' },
        { href: '/airline/bookings', label: 'Bookings' },
      ]}
      actions={<DemoAccount />}
    >
      <h1 className="text-page-title">Flights</h1>
      <EmptyState
        title="No flights yet"
        description="Add your first flight to start selling seats."
        action={<LinkButton href="/ui-kit">Back to the UI kit</LinkButton>}
      />
    </ConsoleShell>
  );
}
