import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { apiServer } from '@/lib/api/server';
import { requestPath, requireRole } from '@/lib/auth/server';
import {
  DeactivatedNotice,
  loadConsoleAirline,
  NoAirline,
} from '../_components/console-airline';
import { loadAirports } from '../_components/load-airports';
import { NewFlightForm } from './_components/new-flight-form';

export const metadata: Metadata = { title: 'Add flight' };

/** FLT-03: a new flight of the moderator's airline; its cabins come next. */
export default async function NewFlightPage() {
  const user = await requireRole(
    'airline_moderator',
    await requestPath('/airline/flights/new'),
  );
  const api = await apiServer();
  const loaded = await loadConsoleAirline(api, user);
  if ('problem' in loaded)
    return <NoAirline title="Add flight" problem={loaded.problem} />;
  const airports = await loadAirports(api);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link
        href="/airline/flights"
        className="inline-flex min-h-11 items-center gap-2 self-start font-semibold underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to flights
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">Add flight</h1>
        <p className="text-text-2">
          Type each time in its airport&apos;s own local time. Each time field
          names its airport&apos;s time zone.
        </p>
      </div>
      <DeactivatedNotice airline={loaded.airline} />
      {airports.length < 2 ? (
        <EmptyState
          title="No airports to choose from"
          description="A flight needs two airports from the airports list, and it has fewer. Ask an administrator."
        />
      ) : (
        <NewFlightForm airports={airports} />
      )}
    </div>
  );
}
