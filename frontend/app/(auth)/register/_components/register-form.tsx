'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { auth } from '@/lib/api/client';
import type { User } from '@/lib/api/types';
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH } from '@/lib/auth/password';
import { textOf, useApiForm } from '@/lib/use-api-form';

export function RegisterForm() {
  const [created, setCreated] = useState<User>();

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    setCreated(
      await auth.register({
        name: textOf(data, 'name'),
        email: textOf(data, 'email'),
        password: textOf(data, 'password'),
        acceptedTerms: data.has('acceptedTerms'),
      }),
    );
  });

  if (created) return <AccountCreated user={created} />;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-page-title">Create an account</h1>
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Name" error={fieldErrors.name}>
        {(control) => <Input {...control} name="name" autoComplete="name" />}
      </Field>
      <Field label="Email" error={fieldErrors.email}>
        {(control) => (
          <Input {...control} name="email" type="email" autoComplete="email" />
        )}
      </Field>
      <Field label="Password" hint={PASSWORD_HINT} error={fieldErrors.password}>
        {(control) => (
          <Input
            {...control}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN_LENGTH}
          />
        )}
      </Field>
      <Checkbox
        name="acceptedTerms"
        required
        label="I accept the terms and the privacy policy"
        error={fieldErrors.acceptedTerms}
      />
      <Button type="submit" loading={pending}>
        Create account
      </Button>
      <p>
        Do you have an account?{' '}
        <Link
          href="/login"
          className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}

/** The API creates the account, but does not log the person in. */
function AccountCreated({ user }: { user: User }) {
  const heading = useRef<HTMLHeadingElement>(null);

  // The form is gone: without this, the keyboard focus would be lost.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="flex flex-col gap-4">
      <h1 ref={heading} tabIndex={-1} className="text-page-title outline-none">
        {user.emailVerified ? 'Your account is ready' : 'Check your email'}
      </h1>
      <p className="text-text-2">
        {user.emailVerified
          ? 'Log in to book flights and hotels.'
          : `We sent a link to ${user.email}. Open it to confirm your address. You can log in now, but you can book only after that.`}
      </p>
      <LinkButton href="/login">Log in</LinkButton>
    </div>
  );
}
