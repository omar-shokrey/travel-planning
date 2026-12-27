'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/auth-provider';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import { linkRefused } from '@/lib/auth/email-link';
import { loginPath } from '@/lib/auth/next-path';
import { useApiForm } from '@/lib/use-api-form';
import { AuthMessage } from '../../_components/auth-message';

/**
 * The link works once, so opening the page does not use it: some mail programs
 * open every link to check it. The visitor confirms with the button.
 */
export function VerifyEmail({ token }: { token?: string }) {
  const { user, refresh } = useAuth();
  const [result, setResult] = useState<'done' | 'refused'>();

  const { onSubmit, pending, error } = useApiForm(async () => {
    let next: 'done' | 'refused' = 'done';
    try {
      await api.get('/auth/verify-email', { params: { token } });
    } catch (failure) {
      if (!linkRefused(toApiError(failure))) throw failure;
      next = 'refused';
    }
    // Shows the account as it is now. A failed reload changes no result.
    await refresh().catch(() => undefined);
    setResult(next);
  });

  if (result === 'done') {
    return (
      <AuthMessage title="Your email is confirmed">
        <p className="text-text-2">You can now book flights and hotels.</p>
        {user ? (
          <LinkButton href="/">Find a trip</LinkButton>
        ) : (
          <LinkButton href="/login">Log in</LinkButton>
        )}
      </AuthMessage>
    );
  }

  if (!token || result === 'refused') {
    return <NewLink refused={result === 'refused'} />;
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="text-page-title">Confirm your email</h1>
      <p className="text-text-2">
        One last step: confirm that this email address is yours.
      </p>
      {error && <Notice tone="danger">{error}</Notice>}
      <Button type="submit" loading={pending}>
        Confirm my email
      </Button>
    </form>
  );
}

/** No link, or one that does not work: a new one needs a login. */
function NewLink({ refused }: { refused: boolean }) {
  const { user, loading } = useAuth();
  const [sent, setSent] = useState(false);

  const { onSubmit, pending, error } = useApiForm(async () => {
    await api.post('/auth/resend-verification');
    setSent(true);
  });

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="sr-only">
          Loading
        </p>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-15" />
        <Skeleton className="h-11" />
      </div>
    );
  }

  if (user?.emailVerified) {
    return (
      <AuthMessage key="verified" title="Your email is already confirmed">
        <p className="text-text-2">There is nothing more to do.</p>
        <LinkButton href="/">Go to the home page</LinkButton>
      </AuthMessage>
    );
  }

  if (user && sent) {
    return (
      <AuthMessage key="sent" title="Check your email">
        <p className="break-words text-text-2">
          We sent a new link to {user.email}. It works once, for 24 hours. Older
          links no longer work.
        </p>
        <LinkButton href="/">Go to the home page</LinkButton>
      </AuthMessage>
    );
  }

  const title = refused ? 'This link does not work' : 'Confirm your email';
  const why = refused
    ? 'It has expired, was already used, or was replaced by a newer one.'
    : 'You need the link from our email to confirm your address.';

  if (!user) {
    return (
      <AuthMessage key="guest" title={title}>
        <p className="text-text-2">
          {why} Log in to check your account or get a new link.
        </p>
        <LinkButton href={loginPath('/verify-email')}>Log in</LinkButton>
      </AuthMessage>
    );
  }

  return (
    <AuthMessage key="resend" title={title}>
      <p className="break-words text-text-2">
        {why} We can send a new link to {user.email}.
      </p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {error && <Notice tone="danger">{error}</Notice>}
        <Button type="submit" loading={pending}>
          Send a new link
        </Button>
      </form>
    </AuthMessage>
  );
}
