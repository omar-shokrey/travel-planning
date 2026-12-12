'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import {
  cancelDescription,
  cancelResult,
  type Flight,
} from '@/lib/airline-flights';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { formatLocalDateTime } from '@/lib/format-date';

/**
 * FLT-06: cancel the flight after a confirmation that says what happens, with
 * the real number of confirmed bookings. The toast gives the API's counts.
 */
export function CancelFlight({
  flight,
  confirmed,
}: {
  flight: Flight;
  confirmed: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string>();

  async function cancel() {
    if (pending) return;
    setPending(true);
    setActionError(undefined);
    try {
      const { data } = await api.post<Schemas['FlightCancellationResponseDto']>(
        `/flights/${encodeURIComponent(flight.id)}/cancel`,
      );
      setOpen(false);
      toast(cancelResult(data));
      router.refresh();
    } catch (error) {
      setActionError(toApiError(error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-text-2">
        Cancelling hides the flight from search and cancels its confirmed
        bookings with a full refund. It cannot be undone.
      </p>
      <Button
        variant="danger"
        onClick={() => {
          setActionError(undefined);
          setOpen(true);
        }}
      >
        Cancel flight
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => void cancel()}
        title={`Cancel ${flight.flightNumber} on ${formatLocalDateTime(flight.departureLocal)}?`}
        description={cancelDescription(confirmed)}
        confirmLabel="Cancel flight"
        cancelLabel="Keep flight"
        pending={pending}
        error={actionError}
      />
    </div>
  );
}
