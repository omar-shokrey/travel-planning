'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';
import { PasswordInput } from '../../_components/password-input';

type ModeratorRole = Schemas['CreateModeratorDto']['role'];

export interface ProviderOption {
  id: string;
  type: Schemas['ProviderType'];
  label: string;
}

const ROLES: {
  value: ModeratorRole;
  label: string;
  type: ProviderOption['type'];
}[] = [
  { value: 'hotel_moderator', label: 'Hotel moderator', type: 'hotel' },
  { value: 'airline_moderator', label: 'Airline moderator', type: 'airline' },
];

/**
 * ACC-13. The provider list follows the role: hotels or airlines. `preset`
 * starts the form on one provider, such as an airline just created.
 */
export function ModeratorForm({
  providers,
  preset,
}: {
  providers: ProviderOption[];
  preset?: { type: ProviderOption['type']; providerId: string } | null;
}) {
  const router = useRouter();
  const [role, setRole] = useState<ModeratorRole>(
    ROLES.find(({ type }) => type === preset?.type)?.value ?? 'hotel_moderator',
  );
  const [created, setCreated] = useState<string>();
  // A new key empties the form after a moderator is created.
  const [formKey, setFormKey] = useState(0);
  const type = ROLES.find(({ value }) => value === role)?.type ?? 'hotel';
  const choices = providers.filter((provider) => provider.type === type);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['CreateModeratorDto'] = {
      name: textOf(data, 'name').trim(),
      email: textOf(data, 'email').trim(),
      role,
      providerId: textOf(data, 'providerId'),
      temporaryPassword: textOf(data, 'temporaryPassword'),
    };
    const { data: account } = await api.post<Schemas['UserResponseDto']>(
      '/admin/moderators',
      body,
    );
    setCreated(account.name);
    setFormKey((key) => key + 1);
    router.refresh();
  });

  return (
    <div className="flex flex-col gap-4">
      {created && (
        <Notice>
          {`${created}'s account is ready. Give the temporary password you chose to the moderator; they must change it at first login.`}
        </Notice>
      )}
      <form
        key={formKey}
        onSubmit={(event) => {
          setCreated(undefined);
          return onSubmit(event);
        }}
        aria-label="New moderator"
        className="flex flex-col gap-4"
      >
        {error && <Notice tone="danger">{error}</Notice>}
        <Field label="Name" error={fieldErrors.name}>
          {(control) => <Input {...control} name="name" autoComplete="off" />}
        </Field>
        <Field label="Email" error={fieldErrors.email}>
          {(control) => (
            <Input
              {...control}
              name="email"
              type="email"
              autoComplete="off"
              spellCheck={false}
            />
          )}
        </Field>
        <Field label="Role" error={fieldErrors.role}>
          {(control) => (
            <Select
              {...control}
              name="role"
              value={role}
              onChange={(event) => setRole(event.target.value as ModeratorRole)}
            >
              {ROLES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          // A new list when the role changes, so no old choice is kept.
          key={type}
          label={type === 'hotel' ? 'Hotel' : 'Airline'}
          hint="The one provider this moderator manages."
          error={fieldErrors.providerId}
        >
          {(control) => (
            <Select
              {...control}
              name="providerId"
              defaultValue={
                preset?.type === type && formKey === 0 ? preset.providerId : ''
              }
              disabled={choices.length === 0}
            >
              <option value="" disabled>
                {choices.length === 0
                  ? `No ${type === 'hotel' ? 'hotels' : 'airlines'} yet`
                  : `Choose ${type === 'hotel' ? 'a hotel' : 'an airline'}`}
              </option>
              {choices.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label="Temporary password"
          hint="At least 8 characters, with a letter and a digit."
          error={fieldErrors.temporaryPassword}
        >
          {(control) => (
            <PasswordInput
              {...control}
              name="temporaryPassword"
              minLength={8}
            />
          )}
        </Field>
        <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <LinkButton href="/admin/accounts" variant="secondary">
            Cancel
          </LinkButton>
          <Button type="submit" loading={pending}>
            Create moderator
          </Button>
        </div>
      </form>
    </div>
  );
}
