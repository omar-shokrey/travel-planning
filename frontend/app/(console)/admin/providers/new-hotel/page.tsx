import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { requireRole } from '@/lib/auth/server';
import { NewHotelForm } from './_components/new-hotel-form';

export const metadata: Metadata = { title: 'New hotel' };

/**
 * HTL-01: an admin creates a hotel profile: name, address, city (the country
 * follows it), description, star class and amenities.
 */
export default async function NewHotelPage() {
  await requireRole('admin', '/admin/providers/new-hotel');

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
        <h1 className="text-page-title">New hotel</h1>
        <p className="text-text-2">
          The profile travellers see in search. Its moderator adds the photos,
          the rooms and the policies after you create one for it.
        </p>
      </div>
      <NewHotelForm />
    </div>
  );
}
