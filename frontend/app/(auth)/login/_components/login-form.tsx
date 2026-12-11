'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/auth-provider';
import type { User } from '@/lib/api/types';
import { pathAfterLogin } from '@/lib/auth/next-path';
import { textOf, useApiForm } from '@/lib/use-api-form';

interface LoginFormProps {
  next?: string;
  suspended: boolean;
}

export function LoginForm({ next, suspended }: LoginFormProps) {
  const { login, refresh } = useAuth();
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  const enter = useCallback(
    (user: User) => {
      router.replace(pathAfterLogin(user, next));
      // Forgets redirects that were loaded while nobody was logged in.
      router.refresh();
    },
    [router, next],
  );

  // The access token lasts minutes, the session longer. So most people who are
  // sent here only need a new token: ask for it before showing the form.
  useEffect(() => {
    let current = true;
    refresh()
      .catch(() => null)
      .then((user) => {
        if (!current) return;
        if (user) enter(user);
        else setChecking(false);
      });
    return () => {
      current = false;
    };
  }, [refresh, enter]);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    enter(await login(textOf(data, 'email'), textOf(data, 'password')));
  });

  if (checking) return <CheckingSession />;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-page-title">Log in</h1>
      {suspended && !error && (
        <Notice tone="danger">
          Your account is suspended. You can still browse as a guest.
        </Notice>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      <Field label="Email" error={fieldErrors.email}>
        {(control) => (
          <Input {...control} name="email" type="email" autoComplete="email" />
        )}
      </Field>
      <Field label="Password" error={fieldErrors.password}>
        {(control) => (
          <Input
            {...control}
            name="password"
            type="password"
            autoComplete="current-password"
          />
        )}
      </Field>
      <Button type="submit" loading={pending}>
        Log in
      </Button>
      <div className="flex flex-wrap justify-between gap-x-4">
        <TextLink href="/forgot-password">Forgot your password?</TextLink>
        <TextLink href="/register">Create an account</TextLink>
      </div>
    </form>
  );
}

function TextLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4"
    >
      {children}
    </Link>
  );
}

function CheckingSession() {
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        Checking if you are logged in
      </p>
      <Skeleton className="h-9 w-32" />
      <Skeleton className="h-15" />
      <Skeleton className="h-15" />
      <Skeleton className="h-11" />
      <Skeleton className="h-11 w-2/3" />
    </div>
  );
}
