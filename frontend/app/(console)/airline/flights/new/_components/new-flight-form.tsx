'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import {
  type Airport,
  type Flight,
  flightInputErrors,
  toCreateFlightBody,
} from '@/lib/airline-flights';
import { ApiError, toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import { textOf, useApiForm } from '@/lib/use-api-form';
import {
  type Schedule,
  ScheduleFields,
} from '../../_components/schedule-fields';

const EMPTY: Schedule = {
  departureAirport: '',
  arrivalAirport: '',
  departureLocal: '',
  arrivalLocal: '',
};

/**
 * FLT-03: `POST /api/flights` with the number, the airports and the local
 * times as typed. The airline and the status are the API's to set. Then the
 * edit page, to add the cabins.
 */
export function NewFlightForm({ airports }: { airports: Airport[] }) {
  const router = useRouter();
  const toast = useToast();
  const [schedule, setSchedule] = useState(EMPTY);
  // After the flight is created the page is leaving: nothing is sent again.
  const [created, setCreated] = useState(false);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const input = { flightNumber: textOf(data, 'flightNumber'), ...schedule };
    const errors = flightInputErrors(input);
    if (Object.keys(errors).length > 0)
      throw new ApiError(400, 'Validation failed', errors);
    try {
      const { data: flight } = await api.post<Flight>(
        '/flights',
        toCreateFlightBody(input),
      );
      setCreated(true);
      toast(`${flight.flightNumber} added. Now add its cabins.`);
      router.push(`/airline/flights/${encodeURIComponent(flight.id)}`);
    } catch (failure) {
      const apiError = toApiError(failure);
      // 409: the same number on the same departure date.
      if (apiError.status === 409)
        throw new ApiError(409, apiError.message, {
          flightNumber: apiError.message,
        });
      throw apiError;
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field
        label="Flight number"
        hint="2 to 10 letters or digits, such as MS123. Unique per departure date."
        error={fieldErrors.flightNumber}
        className="md:max-w-xs"
      >
        {(control) => (
          <Input
            {...control}
            name="flightNumber"
            maxLength={10}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="uppercase"
          />
        )}
      </Field>
      <ScheduleFields
        airports={airports}
        value={schedule}
        onChange={setSchedule}
        errors={fieldErrors}
      />
      <p className="text-small text-text-2">
        The flight is created as scheduled, with no cabins. Travellers can book
        it once it has a cabin.
      </p>
      <Button type="submit" loading={pending || created} className="self-start">
        Add flight
      </Button>
    </form>
  );
}
