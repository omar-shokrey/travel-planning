'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Checkbox, Radio, RadioGroup } from '@/components/ui/choice';
import { Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api/client';
import { COUNTRIES } from '@/lib/api/mocks/countries';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Itinerary = Schemas['ItineraryDetailResponseDto'];

/** ITN-01 and ITN-20: title, countries, first day and who can see it. */
export function SettingsForm({ itinerary }: { itinerary: Itinerary }) {
  const router = useRouter();
  const toast = useToast();

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['UpdateItineraryDto'] = {
      title: textOf(data, 'title'),
      countries: data.getAll('countries').map(String),
      startDate: textOf(data, 'startDate'),
      visibility:
        textOf(data, 'visibility') === 'public' ? 'public' : 'private',
    };
    await api.patch(`/itineraries/${encodeURIComponent(itinerary.id)}`, body);
    toast('Itinerary saved');
    router.refresh();
  });

  // Keep a country the list does not have yet, so saving does not drop it.
  const countries = [
    ...COUNTRIES,
    ...itinerary.countries
      .filter((code) => !COUNTRIES.some((country) => country.code === code))
      .map((code) => ({ code, name: code })),
  ];

  const countriesError =
    fieldErrors.countries ??
    Object.entries(fieldErrors).find(([field]) =>
      field.startsWith('countries.'),
    )?.[1];

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Title" error={fieldErrors.title}>
        {(control) => (
          <Input
            {...control}
            name="title"
            maxLength={100}
            defaultValue={itinerary.title}
          />
        )}
      </Field>
      <fieldset className="flex flex-col">
        <legend className="text-caption font-bold">
          Countries (one or more)
        </legend>
        <div className="grid md:grid-cols-2">
          {countries.map(({ code, name }) => (
            <Checkbox
              key={code}
              name="countries"
              value={code}
              label={name}
              defaultChecked={itinerary.countries.includes(code)}
            />
          ))}
        </div>
        {countriesError && <FieldError>{countriesError}</FieldError>}
      </fieldset>
      <Field
        label="First day"
        hint="The dates of every day follow from it."
        error={fieldErrors.startDate}
      >
        {(control) => (
          <Input
            {...control}
            name="startDate"
            type="date"
            defaultValue={itinerary.startDate}
          />
        )}
      </Field>
      <RadioGroup legend="Who can see it">
        <Radio
          name="visibility"
          value="private"
          label="Only me"
          defaultChecked={itinerary.visibility === 'private'}
        />
        <Radio
          name="visibility"
          value="public"
          label="Everyone: it can be found, read and copied by other travellers"
          defaultChecked={itinerary.visibility === 'public'}
        />
      </RadioGroup>
      {fieldErrors.visibility && (
        <FieldError>{fieldErrors.visibility}</FieldError>
      )}
      <Button type="submit" loading={pending} className="self-start">
        Save itinerary
      </Button>
    </form>
  );
}
