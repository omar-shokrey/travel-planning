'use client';

import { Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type KeyboardEvent, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldError } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  addAmenity,
  AMENITIES_MAX,
  AMENITY_MAX_LENGTH,
  amenitiesError,
  HOTEL_ADDRESS_MAX,
  HOTEL_DESCRIPTION_MAX,
  HOTEL_NAME_MAX,
} from '@/lib/admin-providers';
import { ApiError, toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import { CITIES } from '@/lib/api/mocks/cities';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';
import { CreatedProvider } from '../../_components/created-provider';

type Hotel = Schemas['HotelResponseDto'];

/** The API's answer to a city it does not know, without a field. */
const CITY_NOT_FOUND = 'City not found';

/**
 * HTL-01: `POST /api/hotels` with the profile. The country follows the city
 * (the API copies it). Photos are added later by the hotel's moderator.
 */
export function NewHotelForm() {
  const router = useRouter();
  const amenityHint = useId();
  const [amenities, setAmenities] = useState<string[]>([]);
  const [typed, setTyped] = useState('');
  const [amenityError, setAmenityError] = useState<string>();
  const [created, setCreated] = useState<Hotel>();
  const [formKey, setFormKey] = useState(0);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['CreateHotelDto'] = {
      name: textOf(data, 'name').trim(),
      addressLine: textOf(data, 'addressLine').trim(),
      cityId: textOf(data, 'cityId'),
      description: textOf(data, 'description').trim(),
      starClass: Number(textOf(data, 'starClass')),
      amenities,
    };
    const errors: Record<string, string> = {};
    if (!body.name) errors.name = 'Enter the name of the hotel.';
    if (!body.addressLine) errors.addressLine = 'Enter its street address.';
    if (!body.cityId) errors.cityId = 'Choose the city.';
    if (!body.starClass) errors.starClass = 'Choose the star class.';
    if (!body.description) errors.description = 'Describe the hotel.';
    if (Object.keys(errors).length > 0)
      throw new ApiError(400, 'Validation failed', errors);
    try {
      const { data: hotel } = await api.post<Hotel>('/hotels', body);
      setCreated(hotel);
      router.refresh();
    } catch (failure) {
      const apiError = toApiError(failure);
      if (apiError.message === CITY_NOT_FOUND)
        throw new ApiError(400, CITY_NOT_FOUND, {
          cityId: 'This city is not in the reference data.',
        });
      throw apiError;
    }
  });

  function add() {
    const next = addAmenity(amenities, typed);
    setAmenityError(next.error);
    if (next.error) return;
    setAmenities(next.amenities);
    setTyped('');
  }

  // Enter in the amenity box adds it, and does not send the whole form.
  function onAmenityKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    add();
  }

  if (created)
    return (
      <CreatedProvider
        type="hotel"
        id={created.id}
        name={created.name}
        onAnother={() => {
          setCreated(undefined);
          setAmenities([]);
          setTyped('');
          setAmenityError(undefined);
          setFormKey((key) => key + 1);
        }}
      />
    );

  const listError = amenityError ?? amenitiesError(fieldErrors);

  return (
    <form
      key={formKey}
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-4"
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Name" error={fieldErrors.name}>
        {(control) => (
          <Input
            {...control}
            name="name"
            maxLength={HOTEL_NAME_MAX}
            autoComplete="organization"
          />
        )}
      </Field>
      <Field label="Address" error={fieldErrors.addressLine}>
        {(control) => (
          <Input
            {...control}
            name="addressLine"
            maxLength={HOTEL_ADDRESS_MAX}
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
            <Select {...control} name="cityId" defaultValue="">
              <option value="" disabled>
                Choose a city
              </option>
              {CITIES.map(({ id, name, countryName }) => (
                <option key={id} value={id}>
                  {name}, {countryName}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Star class" error={fieldErrors.starClass}>
          {(control) => (
            <Select {...control} name="starClass" defaultValue="">
              <option value="" disabled>
                Choose
              </option>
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
            maxLength={HOTEL_DESCRIPTION_MAX}
            rows={5}
          />
        )}
      </Field>

      <div
        role="group"
        aria-labelledby={`${amenityHint}-label`}
        className="flex flex-col gap-2"
      >
        <p id={`${amenityHint}-label`} className="text-caption font-bold">
          Amenities{' '}
          <span className="font-normal text-text-2">
            (optional, {amenities.length} of {AMENITIES_MAX})
          </span>
        </p>
        {amenities.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Chosen amenities">
            {amenities.map((amenity) => (
              <li
                key={amenity}
                className="inline-flex items-center gap-1 rounded-chip border border-field-border bg-surface ps-4 text-small"
              >
                {amenity}
                <IconButton
                  label={`Remove ${amenity}`}
                  onClick={() =>
                    setAmenities((list) =>
                      list.filter((item) => item !== amenity),
                    )
                  }
                >
                  <X className="size-4" aria-hidden />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-start gap-2">
          <Field
            label="Amenity to add"
            hint="Such as Wi-Fi or Pool. Enter adds it."
            error={listError}
            className="min-w-0 flex-1 basis-56"
          >
            {(control) => (
              <Input
                {...control}
                value={typed}
                maxLength={AMENITY_MAX_LENGTH + 1}
                disabled={amenities.length >= AMENITIES_MAX}
                onChange={(event) => {
                  setTyped(event.target.value);
                  setAmenityError(undefined);
                }}
                onKeyDown={onAmenityKey}
              />
            )}
          </Field>
          <Button
            type="button"
            variant="secondary"
            className="mt-6"
            disabled={amenities.length >= AMENITIES_MAX}
            onClick={add}
          >
            <Plus className="size-4" aria-hidden />
            Add
          </Button>
        </div>
        {amenities.length >= AMENITIES_MAX && (
          <FieldError>The list is full. Remove one to add another.</FieldError>
        )}
      </div>

      <p className="text-small text-text-2">
        Photos, rooms and policies are added by the hotel&apos;s moderator.
      </p>

      <Button type="submit" loading={pending} className="self-start">
        Create hotel
      </Button>
    </form>
  );
}
