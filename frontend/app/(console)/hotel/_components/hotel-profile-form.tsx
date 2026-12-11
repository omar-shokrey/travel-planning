'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api/client';
import { CITIES } from '@/lib/api/mocks/cities';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Hotel = Schemas['HotelDetailsResponseDto'];

/** The API's limits (UpdateHotelDto). */
const MAX_AMENITIES = 30;

/** HTL-01: the moderator edits the profile of their own hotel. */
export function HotelProfileForm({ hotel }: { hotel: Hotel }) {
  const router = useRouter();
  const toast = useToast();

  // The city list is a sample until the API lists cities; keep the hotel's own.
  const cities = CITIES.some(({ id }) => id === hotel.cityId)
    ? CITIES
    : [
        {
          id: hotel.cityId,
          name: hotel.cityId,
          countryCode: '',
          countryName: '',
        },
        ...CITIES,
      ];

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['UpdateHotelDto'] = {
      name: textOf(data, 'name'),
      addressLine: textOf(data, 'addressLine'),
      cityId: textOf(data, 'cityId'),
      starClass: Number(textOf(data, 'starClass')),
      description: textOf(data, 'description'),
      // One per line; the API trims them and removes duplicates.
      amenities: textOf(data, 'amenities')
        .split('\n')
        .map((amenity) => amenity.trim())
        .filter(Boolean),
    };
    await api.patch(`/hotels/${encodeURIComponent(hotel.id)}`, body);
    toast('Profile saved');
    router.refresh();
  });

  // An error on one amenity comes as "amenities.3".
  const amenitiesError =
    fieldErrors.amenities ??
    Object.entries(fieldErrors).find(([field]) =>
      field.startsWith('amenities.'),
    )?.[1];

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Name" error={fieldErrors.name}>
        {(control) => (
          <Input
            {...control}
            name="name"
            defaultValue={hotel.name}
            maxLength={100}
          />
        )}
      </Field>
      <Field label="Address" error={fieldErrors.addressLine}>
        {(control) => (
          <Input
            {...control}
            name="addressLine"
            defaultValue={hotel.addressLine}
            maxLength={200}
            autoComplete="street-address"
          />
        )}
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="City"
          hint="The country follows the city."
          error={fieldErrors.cityId}
        >
          {(control) => (
            <Select {...control} name="cityId" defaultValue={hotel.cityId}>
              {cities.map(({ id, name, countryName }) => (
                <option key={id} value={id}>
                  {countryName ? `${name}, ${countryName}` : name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Star class" error={fieldErrors.starClass}>
          {(control) => (
            <Select
              {...control}
              name="starClass"
              defaultValue={String(hotel.starClass)}
            >
              {[1, 2, 3, 4, 5].map((stars) => (
                <option key={stars} value={stars}>
                  {stars} {stars === 1 ? 'star' : 'stars'}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Description" error={fieldErrors.description}>
        {(control) => (
          <Textarea
            {...control}
            name="description"
            defaultValue={hotel.description}
            maxLength={2000}
            rows={5}
          />
        )}
      </Field>
      <Field
        label="Amenities"
        optional
        hint={`One per line, up to ${MAX_AMENITIES}, such as Wi-Fi or Pool.`}
        error={amenitiesError}
      >
        {(control) => (
          <Textarea
            {...control}
            name="amenities"
            defaultValue={hotel.amenities.join('\n')}
            rows={4}
          />
        )}
      </Field>
      <Button type="submit" loading={pending} className="self-start">
        Save profile
      </Button>
    </form>
  );
}
