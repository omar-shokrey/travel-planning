'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { LinkButton } from '@/components/ui/link-button';
import { api } from '@/lib/api/client';
import type { User } from '@/lib/api/types';
import { AccountSkeleton } from './account-skeleton';
import { DeactivateAccount } from './deactivate-account';
import { ProfileForm } from './profile-form';

type State =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; user: User };

/**
 * The account page. The user is loaded from the API in an effect, in the
 * browser. An expired login or a suspended account is handled by
 * `lib/api/create-api.ts`, which sends the visitor to the login page.
 */
export function AccountContent() {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: 'loading' });
  // Bumped by "Try again" to run the effect once more.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<User>('/users/me')
      .then(({ data }) => {
        if (cancelled) return;
        if (data.mustChangePassword) {
          router.replace('/change-password');
          return;
        }
        setState({ status: 'ready', user: data });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, router]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  }

  if (state.status === 'loading') return <AccountSkeleton />;
  if (state.status === 'error') {
    return (
      <ErrorState
        titleAs="h1"
        title="Your account could not be loaded"
        onRetry={retry}
        className="px-gutter"
      />
    );
  }

  const { user } = state;
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-gutter py-8">
      <h1 className="text-page-title">Account settings</h1>

      <Section id="profile" title="Profile">
        <ProfileForm user={user} />
      </Section>

      <Section id="password" title="Password">
        <p className="text-text-2">Change the password you use to log in.</p>
        <LinkButton
          href="/change-password"
          variant="secondary"
          className="self-start"
        >
          Change password
        </LinkButton>
      </Section>

      {/* The API lets only registered users close their own account. */}
      {user.role === 'user' && (
        <Section id="deactivate" title="Deactivate account">
          <DeactivateAccount />
        </Section>
      )}
    </div>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <section aria-labelledby={id} className="flex flex-col gap-4">
        <h2 id={id} className="text-section">
          {title}
        </h2>
        {children}
      </section>
    </Card>
  );
}
