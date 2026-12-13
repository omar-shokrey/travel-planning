'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import {
  AIRLINE_CODE_MAX,
  AIRLINE_NAME_MAX,
  LOGO_TYPES,
  logoError,
} from '@/lib/airline-console';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { imageUrl } from '@/lib/api-url';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Airline = Schemas['AirlineResponseDto'];

/** A 5 MB logo on a slow line needs more than the usual 15 seconds. */
const UPLOAD_TIMEOUT_MS = 120_000;

/**
 * FLT-01, GEN-08: name, code and logo of the moderator's own airline. Only
 * what changed is sent (multipart); a new logo replaces the old one.
 */
export function AirlineProfileForm({ airline }: { airline: Airline }) {
  const router = useRouter();
  const toast = useToast();
  const [preview, setPreview] = useState<string>();
  const [fileError, setFileError] = useState<string>();
  // Emptied after a save, so the same logo is not sent twice.
  const logoInput = useRef<HTMLInputElement>(null);

  // The preview is a link to the chosen file in memory: free it when done.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body = new FormData();
    const name = textOf(data, 'name').trim();
    const code = textOf(data, 'code').trim().toUpperCase();
    if (name !== airline.name) body.append('name', name);
    if (code !== airline.code) body.append('code', code);
    const logo = data.get('logo');
    if (logo instanceof File && logo.size > 0) {
      const problem = logoError(logo);
      if (problem) throw new ApiError(400, problem, { logo: problem });
      body.append('logo', logo);
    }
    if ([...body.keys()].length === 0) {
      toast('Nothing to save: the profile has not changed');
      return;
    }
    await api.patch(`/airlines/${encodeURIComponent(airline.id)}`, body, {
      timeout: UPLOAD_TIMEOUT_MS,
    });
    setPreview(undefined);
    if (logoInput.current) logoInput.current.value = '';
    toast('Profile saved');
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="grid gap-4 md:grid-cols-[1fr_12rem]">
        <Field label="Name" error={fieldErrors.name}>
          {(control) => (
            <Input
              {...control}
              name="name"
              defaultValue={airline.name}
              maxLength={AIRLINE_NAME_MAX}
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
              defaultValue={airline.code}
              maxLength={AIRLINE_CODE_MAX}
              autoCapitalize="characters"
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
              alt="The new logo, not saved yet"
              className="size-full object-contain"
            />
          ) : airline.logoUrl ? (
            <Image
              src={imageUrl(airline.logoUrl)}
              alt={`Logo of ${airline.name}`}
              fill
              sizes="6rem"
              className="object-contain"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-caption text-text-2">
              No logo
            </span>
          )}
        </div>
        <Field
          label="New logo"
          optional
          hint="JPG or PNG, 5 MB at most. It replaces the current logo when you save."
          error={fileError ?? fieldErrors.logo}
          className="flex-1"
        >
          {(control) => (
            <Input
              {...control}
              ref={logoInput}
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
        Save profile
      </Button>
    </form>
  );
}
