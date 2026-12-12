'use client';

import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { textOf } from '@/lib/use-api-form';
import { CityField } from './entry-forms';
import { FormDialog } from './form-dialog';

/** The API's limit (ITN-05). */
export const MAX_DAYS = 60;

/** ITN-05: a new day at the end, in a city of the list. */
export function AddDay({
  itineraryId,
  lastCityId,
  variant = 'primary',
}: {
  itineraryId: string;
  /** The city of the last day, so a trip goes on where it was. */
  lastCityId?: string;
  variant?: 'primary' | 'secondary';
}) {
  return (
    <FormDialog
      trigger="Add a day"
      triggerVariant={variant}
      title="Add a day"
      description="It comes after the last day. You can move it afterwards."
      submitLabel="Add day"
      done="Day added"
      send={(data) =>
        api.post(`/itineraries/${encodeURIComponent(itineraryId)}/days`, {
          cityId: textOf(data, 'cityId'),
          notes: textOf(data, 'notes') || undefined,
        } satisfies Schemas['AddDayDto'])
      }
    >
      {(errors) => (
        <>
          <CityField
            name="cityId"
            label="City"
            initial={lastCityId}
            error={errors.cityId}
          />
          <Field label="Notes" optional error={errors.notes}>
            {(control) => <Textarea {...control} name="notes" rows={3} />}
          </Field>
        </>
      )}
    </FormDialog>
  );
}
