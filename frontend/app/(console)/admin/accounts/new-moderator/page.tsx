import type { Metadata } from 'next';
import { apiServer } from '@/lib/api/server';
import { readModeratorPreset } from '@/lib/admin-providers';
import { requestPath, requireRole } from '@/lib/auth/server';
import { loadProviders } from '../_components/load-providers';
import { ModeratorForm } from './_components/moderator-form';

export const metadata: Metadata = { title: 'New moderator' };

/**
 * ACC-13: create a hotel or airline moderator linked to one provider, with a
 * temporary password. The providers come from `GET /api/admin/providers`.
 * `?type=&providerId=` (from a new airline or hotel) chooses that provider.
 */
export default async function NewModeratorPage({
  searchParams,
}: PageProps<'/admin/accounts/new-moderator'>) {
  await requireRole(
    'admin',
    await requestPath('/admin/accounts/new-moderator'),
  );
  const providers = await loadProviders(await apiServer());
  const preset = readModeratorPreset(await searchParams, providers);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">New moderator</h1>
        <p className="text-text-2">
          A moderator manages exactly one airline or hotel. You choose a
          temporary password and give it to them; they must change it at their
          first login.
        </p>
      </div>
      <ModeratorForm
        preset={preset}
        providers={providers.map(({ id, name, type, active, code }) => ({
          id,
          type,
          label: [name, code && `(${code})`, !active && '(deactivated)']
            .filter(Boolean)
            .join(' '),
        }))}
      />
    </div>
  );
}
