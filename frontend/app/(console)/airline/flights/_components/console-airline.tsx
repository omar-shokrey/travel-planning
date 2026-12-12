import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { toApiError } from '@/lib/api/api-error';
import type { apiServer } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';

type Airline = Schemas['AirlineResponseDto'];
type Api = Awaited<ReturnType<typeof apiServer>>;

/**
 * The moderator's own airline, from their assignment, never from the address.
 * `null` when they have none, or it was removed: the page then shows why.
 */
export async function loadConsoleAirline(
  api: Api,
  user: { assignment?: { providerType: string; providerId: string } },
): Promise<{ airline: Airline } | { problem: 'unassigned' | 'removed' }> {
  const airlineId =
    user.assignment?.providerType === 'airline'
      ? user.assignment.providerId
      : null;
  if (!airlineId) return { problem: 'unassigned' };
  try {
    const { data } = await api.get<Airline>(
      `/airlines/${encodeURIComponent(airlineId)}`,
    );
    return { airline: data };
  } catch (error) {
    if (toApiError(error).status !== 404) throw error;
    return { problem: 'removed' };
  }
}

/** As on `/airline`: an empty state for no airline or a removed one. */
export function NoAirline({
  title,
  problem,
}: {
  title: string;
  problem: 'unassigned' | 'removed';
}) {
  return (
    <>
      <h1 className="text-page-title">{title}</h1>
      {problem === 'unassigned' ? (
        <EmptyState
          title="No airline assigned yet"
          description="An administrator must assign an airline to your account. Then you can manage its flights here."
        />
      ) : (
        <EmptyState
          title="Your airline is not available"
          description="It was removed, so its flights cannot be managed. Ask an administrator."
        />
      )}
    </>
  );
}

/** As on `/airline`: a deactivated airline is hidden, but can still be edited. */
export function DeactivatedNotice({
  airline,
}: {
  airline: Airline;
}): ReactNode {
  if (airline.active) return null;
  return (
    <Notice tone="danger">
      Your airline is hidden from search. An administrator deactivated it, so
      its flights cannot be booked; confirmed bookings stay valid. You can still
      manage them here.
    </Notice>
  );
}
