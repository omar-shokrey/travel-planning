'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';
import { AuthMessage } from '../../_components/auth-message';

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string>();

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['ForgotPasswordDto'] = {
      email: textOf(data, 'email').trim(),
    };
    await api.post('/auth/forgot-password', body);
    setSentTo(body.email);
  });

  // The API never tells whether the account exists, so neither does this.
  if (sentTo) {
    return (
      <AuthMessage title="Check your email">
        <p className="break-words text-text-2">
          If an account exists for {sentTo}, we sent it a link to choose a new
          password. The link works once, for 30 minutes.
        </p>
        <p className="text-text-2">
          Nothing arrived? Look in your spam folder, or send it again. A new
          link replaces the old one. Moderators and administrators get a new
          password from an administrator instead.
        </p>
        <LinkButton href="/login">Back to log in</LinkButton>
        <Button variant="secondary" onClick={() => setSentTo(undefined)}>
          Send it again
        </Button>
      </AuthMessage>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-page-title">Forgot your password?</h1>
      <p className="text-text-2">
        Enter the email of your account. We send you a link to choose a new
        password.
      </p>
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Email" error={fieldErrors.email}>
        {(control) => (
          <Input {...control} name="email" type="email" autoComplete="email" />
        )}
      </Field>
      <Button type="submit" loading={pending}>
        Send the link
      </Button>
      <LinkButton href="/login" variant="ghost">
        Back to log in
      </LinkButton>
    </form>
  );
}
