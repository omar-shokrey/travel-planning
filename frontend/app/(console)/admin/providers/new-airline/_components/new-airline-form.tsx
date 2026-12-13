'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import {
  AIRLINE_CODE_MAX,
  AIRLINE_NAME_MAX,
  LOGO_TYPES,
  logoError,
} from '@/lib/airline-console';
import { ApiError, toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';
import { CreatedProvider } from '../../_components/created-provider';

type Airline = Schemas['AirlineResponseDto'];

/** A 5 MB logo on a slow line needs more than the usual 15 seconds. */
const UPLOAD_TIMEOUT_MS = 120_000;

/**
 * 409: "An airline with this code already exists". 413 and 415: the logo is
 * too large, or not a JPG or PNG image.
 */
const FIELD_OF_STATUS: Record<number, string> = {
  409: 'code',
  413: 'logo',
  415: 'logo',
};

/**
 * FLT-01, GEN-08: `POST /api/airlines`, multipart, with the three fields the
 * API requires. Every message, the API's included, is shown next to its field.
 */
export function NewAirlineForm() {
  const router = useRouter();
  const [preview, setPreview] = useState<string>();
  const [fileError, setFileError] = useState<string>();
  const [created, setCreated] = useState<Airline>();
  // A new key empties the form for another airline.
  const [formKey, setFormKey] = useState(0);

  // The preview is a link to the chosen file in memory: free it when done.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const name = textOf(data, 'name').trim();
    const code = textOf(data, 'code').trim().toUpperCase();
    const logo = data.get('logo');
    const errors: Record<string, string> = {};
    if (!name) errors.name = 'Enter the name of the airline.';
    if (!code) errors.code = 'Enter its code, such as MS.';
    if (!(logo instanceof File) || logo.size === 0)
      errors.logo = 'Choose a logo: a JPG or PNG image.';
    else {
      const problem = logoError(logo);
      if (problem) errors.logo = problem;
    }
    if (Object.keys(errors).length > 0)
      throw new ApiError(400, 'Validation failed', errors);

    const body = new FormData();
    body.append('name', name);
    body.append('code', code);
    body.append('logo', logo as File);
    try {
      const { data: airline } = await api.post<Airline>('/airlines', body, {
        timeout: UPLOAD_TIMEOUT_MS,
      });
      setCreated(airline);
      setPreview(undefined);
      router.refresh();
    } catch (failure) {
      // These answers have no field: put each next to the field it is about.
      const apiError = toApiError(failure);
      const field = FIELD_OF_STATUS[apiError.status];
      if (field)
        throw new ApiError(apiError.status, apiError.message, {
          [field]: apiError.message,
        });
      throw apiError;
    }
  });

  if (created)
    return (
      <CreatedProvider
        type="airline"
        id={created.id}
        name={`${created.name} (${created.code})`}
        onAnother={() => {
          setCreated(undefined);
          setFormKey((key) => key + 1);
        }}
      />
    );

  const logoMessage = fileError ?? fieldErrors.logo;

  return (
    <form
      key={formKey}
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-4"
    >
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="grid gap-4 md:grid-cols-[1fr_12rem]">
        <Field label="Name" error={fieldErrors.name}>
          {(control) => (
            <Input
              {...control}
              name="name"
              maxLength={AIRLINE_NAME_MAX}
              autoComplete="organization"
            />
          )}
        </Field>
        <Field
          label="Code"
          hint="Unique, such as MS. Saved in capitals."
          error={fieldErrors.code}
        >
          {(control) => (
            <Input
              {...control}
              name="code"
              maxLength={AIRLINE_CODE_MAX}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="uppercase"
            />
          )}
        </Field>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <div className="relative size-24 shrink-0 overflow-hidden rounded-field border border-border bg-surface">
          {preview ? (
            // A local file: next/image cannot optimise a blob address.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="The chosen logo"
              className="size-full object-contain"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-caption text-text-2">
              No logo
            </span>
          )}
        </div>
        <Field
          label="Logo"
          hint="JPG or PNG, 5 MB at most."
          error={logoMessage}
          className="flex-1"
        >
          {(control) => (
            <Input
              {...control}
              name="logo"
              type="file"
              accept={LOGO_TYPES.join(',')}
              className="py-2"
              onChange={(event) => {
                const file = event.target.files?.[0];
                setPreview(undefined);
                setFileError(undefined);
                if (!file) return;
                const problem = logoError(file);
                if (problem) setFileError(problem);
                else setPreview(URL.createObjectURL(file));
              }}
            />
          )}
        </Field>
      </div>

      <Button type="submit" loading={pending} className="self-start">
        Create airline
      </Button>
    </form>
  );
}
