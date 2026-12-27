'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { useAuth } from '@/context/auth-provider';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { linkRefused } from '@/lib/auth/email-link';
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH } from '@/lib/auth/password';
import { textOf, useApiForm } from '@/lib/use-api-form';
import { AuthMessage } from '../../_components/auth-message';

export function ResetPasswordForm({ token }: { token?: string }) {
  const { refresh } = useAuth();
  const [result, setResult] = useState<'done' | 'refused'>();

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['ResetForgottenPasswordDto'] = {
      token: token ?? '',
      newPassword: textOf(data, 'newPassword'),
    };
    try {
      await api.post('/auth/reset-password', body);
    } catch (failure) {
      if (!linkRefused(toApiError(failure))) throw failure;
      setResult('refused');
      return;
    }
    setResult('done');
    // The API ended every session of the account, maybe also the one here.
    await refresh().catch(() => undefined);
  });

  if (result === 'done') {
    return (
      <AuthMessage title="Password changed">
        <p className="text-text-2">
          Log in with your new password. You were logged out on every device.
        </p>
        <LinkButton href="/login">Log in</LinkButton>
      </AuthMessage>
    );
  }

  if (!token || result === 'refused') {
    return (
      <AuthMessage title="This link does not work">
        <p className="text-text-2">
          A reset link works once, for 30 minutes, and only the newest one
          counts. Ask for a new link to choose your password.
        </p>
        <LinkButton href="/forgot-password">Get a new link</LinkButton>
      </AuthMessage>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-page-title">Choose a new password</h1>
      {error && <Notice tone="danger">{error}</Notice>}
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
        Save new password
      </Button>
    </form>
  );
}
