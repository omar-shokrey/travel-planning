'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/auth-provider';
import { api } from '@/lib/api/client';
import type { Schemas, User } from '@/lib/api/types';
import { pathAfterLogin } from '@/lib/auth/next-path';
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH } from '@/lib/auth/password';
import { textOf, useApiForm } from '@/lib/use-api-form';

export function ChangePasswordForm({ temporary }: { temporary: boolean }) {
  const { refresh } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['ChangePasswordDto'] = {
      currentPassword: textOf(data, 'currentPassword'),
      newPassword: textOf(data, 'newPassword'),
    };
    const { data: user } = await api.patch<User>('/auth/change-password', body);
    // The password is changed now. If the user cannot be read again, the page
    // that comes next reads it: a failure here must not say the change failed.
    await refresh().catch(() => undefined);
    toast('Password changed');
    router.replace(pathAfterLogin(user));
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-page-title">
        {temporary ? 'Choose your own password' : 'Change password'}
      </h1>
      {temporary && (
        <p className="text-text-2">
          You logged in with a temporary password. Choose a new one to continue.
        </p>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      <Field
        label={temporary ? 'Temporary password' : 'Current password'}
        error={fieldErrors.currentPassword}
      >
        {(control) => (
          <Input
            {...control}
            name="currentPassword"
            type="password"
            autoComplete="current-password"
          />
        )}
      </Field>
      <Field
        label="New password"
        hint={PASSWORD_HINT}
        error={fieldErrors.newPassword}
      >
        {(control) => (
          <Input
            {...control}
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN_LENGTH}
          />
        )}
      </Field>
      <Button type="submit" loading={pending}>
        Change password
      </Button>
    </form>
  );
}
