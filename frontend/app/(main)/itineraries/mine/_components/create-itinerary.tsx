'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { Dialog } from '@/components/ui/dialog';
import { Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api/client';
import { COUNTRIES } from '@/lib/api/mocks/countries';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';

/** ITN-01: a title, one or more countries and the first day. */
export function CreateItinerary({
  variant = 'primary',
}: {
  variant?: 'primary' | 'secondary';
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['CreateItineraryDto'] = {
      title: textOf(data, 'title'),
      countries: data.getAll('countries').map(String),
      startDate: textOf(data, 'startDate'),
    };
    const { data: created } = await api.post<Schemas['ItineraryResponseDto']>(
      '/itineraries',
      body,
    );
    toast('Itinerary created');
    // Straight to its editor, to add the days.
    router.push(`/itineraries/${created.id}/edit`);
  });

  const countriesError =
    fieldErrors.countries ??
    Object.entries(fieldErrors).find(([field]) =>
      field.startsWith('countries.'),
    )?.[1];

  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        New itinerary
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="New itinerary"
        description="You can change all of this later."
        dismissible={!pending}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <Field label="Title" error={fieldErrors.title}>
            {(control) => <Input {...control} name="title" maxLength={100} />}
          </Field>
          <fieldset className="flex flex-col">
            <legend className="text-caption font-bold">
              Countries (one or more)
            </legend>
            <div className="grid md:grid-cols-2">
              {COUNTRIES.map(({ code, name }) => (
                <Checkbox
                  key={code}
                  name="countries"
                  value={code}
                  label={name}
                />
              ))}
            </div>
            {countriesError && <FieldError>{countriesError}</FieldError>}
          </fieldset>
          <Field label="First day" error={fieldErrors.startDate}>
            {(control) => <Input {...control} name="startDate" type="date" />}
          </Field>
          <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
            <Button
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Create itinerary
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
