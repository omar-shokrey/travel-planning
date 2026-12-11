import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { apiServer } from '@/lib/api/server';
import type { User } from '@/lib/api/types';
import { requireUser } from '@/lib/auth/server';
import { DeactivateAccount } from './_components/deactivate-account';
import { ProfileForm } from './_components/profile-form';

export const metadata: Metadata = { title: 'Account settings' };

/** ACC-09 (profile and currency), ACC-12 (deactivate), ACC-08 (password). */
export default async function AccountPage() {
  const { role } = await requireUser('/account');

  const api = await apiServer();
  const { data: user } = await api.get<User>('/users/me');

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
      {role === 'user' && (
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
