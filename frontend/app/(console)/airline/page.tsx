import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import { AirlineProfileForm } from './_components/airline-profile-form';
import { BaggageForm } from './_components/baggage-form';
import { CancellationForm } from './_components/cancellation-form';

export const metadata: Metadata = { title: 'Airline console' };

type Airline = Schemas['AirlineResponseDto'];

/** FLT-01 (profile and logo), FLT-08 (extra bags) and FLT-09 (cancellation). */
export default async function AirlinePage() {
  const user = await requireRole('airline_moderator', '/airline');
  // Only the moderator's own airline is ever loaded.
  const airlineId =
    user.assignment?.providerType === 'airline'
      ? user.assignment.providerId
      : null;

  if (!airlineId) {
    return (
      <>
        <h1 className="text-page-title">Your airline</h1>
        <EmptyState
          title="No airline assigned yet"
          description="An administrator must assign an airline to your account. Then you can edit it here."
        />
      </>
    );
  }

  const api = await apiServer();
  let airline: Airline;
  try {
    ({ data: airline } = await api.get<Airline>(
      `/airlines/${encodeURIComponent(airlineId)}`,
    ));
  } catch (error) {
    if (toApiError(error).status !== 404) throw error;
    return (
      <>
        <h1 className="text-page-title">Your airline</h1>
        <EmptyState
          title="Your airline is not available"
          description="It was removed, so it cannot be edited. Ask an administrator."
        />
      </>
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-page-title">{airline.name}</h1>
        <p className="text-text-2">Airline code {airline.code}</p>
      </div>

      {!airline.active && (
        <Notice tone="danger">
          Your airline is hidden from search. An administrator deactivated it,
          so its flights cannot be booked; confirmed bookings stay valid. You
          can still edit it here.
        </Notice>
      )}

      <Section id="profile" title="Profile">
        <AirlineProfileForm airline={airline} />
      </Section>

      <Section id="baggage" title="Extra bags">
        <BaggageForm airline={airline} />
      </Section>

      <Section id="cancellation" title="Cancellation policy">
        <CancellationForm
          airlineId={airline.id}
          tiers={airline.cancellationTiers}
        />
      </Section>
    </div>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <section aria-labelledby={id} className="flex flex-col gap-4">
        <h2 id={id} className="text-section">
          {title}
        </h2>
        {children}
      </section>
    </Card>
  );
}
