import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/server';
import { NewAirlineForm } from './_components/new-airline-form';

export const metadata: Metadata = { title: 'New airline' };

/** FLT-01: an admin creates an airline profile: name, code and logo. */
export default async function NewAirlinePage() {
  await requireRole('admin', '/admin/providers/new-airline');

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Link
        href="/admin/providers"
        className="inline-flex min-h-11 items-center gap-2 self-start font-semibold underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to providers
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">New airline</h1>
        <p className="text-text-2">
          The profile travellers see on its flights. Its moderator adds the
          flights and the policies after you create one for it.
        </p>
      </div>
      <NewAirlineForm />
    </div>
  );
}
