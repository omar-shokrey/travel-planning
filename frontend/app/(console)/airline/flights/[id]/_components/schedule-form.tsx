'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import {
  type Airport,
  AIRPORTS_LOCKED_REASON,
  changesTimes,
  type Flight,
  flightChanges,
  flightInputErrors,
  toInputLocal,
} from '@/lib/airline-flights';
import { ApiError, toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import { useApiForm } from '@/lib/use-api-form';
import {
  type Schedule,
  ScheduleFields,
} from '../../_components/schedule-fields';

/**
 * FLT-05: new local times, and new airports while nothing is booked or held.
 * Only what changed is sent. Moving a time notifies the confirmed passengers,
 * which the form says before it is saved.
 */
export function ScheduleForm({
  flight,
  airports,
  confirmed,
  lockedReason,
}: {
  flight: Flight;
  airports: Airport[];
  confirmed: number;
  lockedReason?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const stored: Schedule = {
    departureAirport: flight.departureAirport,
    arrivalAirport: flight.arrivalAirport,
    departureLocal: toInputLocal(flight.departureLocal),
    arrivalLocal: toInputLocal(flight.arrivalLocal),
  };
  const [schedule, setSchedule] = useState(stored);
  // A 409 from the API locks the airports too, until the page reloads.
  const [lockedByApi, setLockedByApi] = useState<string>();
  const locked = lockedReason ?? lockedByApi;

  const pendingChange = flightChanges(flight, schedule, {
    airportsLocked: Boolean(locked),
  });
  const movesTimes = pendingChange !== null && changesTimes(pendingChange);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async () => {
    const errors = flightInputErrors(
      { flightNumber: flight.flightNumber, ...schedule },
      { withNumber: false },
    );
    if (Object.keys(errors).length > 0)
      throw new ApiError(400, 'Validation failed', errors);
    const body = flightChanges(flight, schedule, {
      airportsLocked: Boolean(locked),
    });
    if (!body) {
      toast('Nothing to save: the times and airports have not changed');
      return;
    }
    try {
      await api.patch(`/flights/${encodeURIComponent(flight.id)}`, body);
    } catch (failure) {
      const apiError = toApiError(failure);
      if (
        apiError.status === 409 &&
        /airports/i.test(apiError.message) &&
        (body.departureAirport || body.arrivalAirport)
      ) {
        setLockedByApi(AIRPORTS_LOCKED_REASON);
        setSchedule((now) => ({
          ...now,
          departureAirport: flight.departureAirport,
          arrivalAirport: flight.arrivalAirport,
        }));
        throw new ApiError(409, apiError.message, {
          departureAirport: apiError.message,
        });
      }
      throw apiError;
    }
    toast(
      changesTimes(body) && confirmed > 0
        ? 'Flight saved. Passengers with confirmed bookings are notified of the new times.'
        : 'Flight saved',
    );
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <ScheduleFields
        airports={airports}
        value={schedule}
        onChange={setSchedule}
        errors={fieldErrors}
        lockedReason={locked}
      />
      {movesTimes && (
        <Notice tone="info">
          {confirmed === 0
            ? 'Passengers with confirmed bookings get a notification of new times. This flight has none yet.'
            : `When you save, the passengers of ${confirmed === 1 ? 'the 1 confirmed booking get' : `all ${confirmed} confirmed bookings get`} a notification of the new times.`}
        </Notice>
      )}
      <Button type="submit" loading={pending} className="self-start">
        Save times and airports
      </Button>
    </form>
  );
}
