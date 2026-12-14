'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/auth-provider';
import { api } from '@/lib/api/client';
import { PLATFORM_CURRENCY } from '@/lib/airline-flights';
import { CURRENCIES } from '@/lib/api/mocks/currencies';
import type { Schemas, User } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';

/** The platform currency (PAY-04): what "no preferred currency" shows. */
const DEFAULT_CURRENCY = PLATFORM_CURRENCY;

/** ACC-09: the API saves the three fields only if all of them are valid. */
export function ProfileForm({ user }: { user: User }) {
  const { refresh } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const phone = textOf(data, 'phone').trim();
    const currency = textOf(data, 'preferredCurrency');
    const body: Schemas['UpdateProfileDto'] = {
      name: textOf(data, 'name'),
      // An empty field removes the value.
      phone: phone || null,
      preferredCurrency: currency || null,
    };
    await api.patch<User>('/users/me', body);
    // The header shows the name and the currency.
    await refresh();
    router.refresh();
    toast('Profile saved');
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Name" error={fieldErrors.name}>
        {(control) => (
          <Input
            {...control}
            name="name"
            defaultValue={user.name}
            autoComplete="name"
            maxLength={100}
          />
        )}
      </Field>
      <div className="flex flex-col gap-1">
        <p className="text-caption font-bold">Email</p>
        <p className="break-all">{user.email}</p>
      </div>
      <Field
        label="Phone"
        optional
        hint="Start with + and the country code, such as +20 10 1234 5678."
        error={fieldErrors.phone}
      >
        {(control) => (
          <Input
            {...control}
            name="phone"
            type="tel"
            defaultValue={user.phone ?? ''}
            autoComplete="tel"
          />
        )}
      </Field>
      <Field
        label="Preferred currency"
        optional
        hint="Only changes how prices are shown. You always pay in EGP."
        error={fieldErrors.preferredCurrency}
      >
        {(control) => (
          <Select
            {...control}
            name="preferredCurrency"
            defaultValue={
              user.preferredCurrency === DEFAULT_CURRENCY
                ? ''
                : (user.preferredCurrency ?? '')
            }
          >
            <option value="">EGP (default)</option>
            {CURRENCIES.filter((code) => code !== DEFAULT_CURRENCY).map(
              (code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ),
            )}
          </Select>
        )}
      </Field>
      <Button type="submit" loading={pending} className="self-start">
        Save profile
      </Button>
    </form>
  );
}
