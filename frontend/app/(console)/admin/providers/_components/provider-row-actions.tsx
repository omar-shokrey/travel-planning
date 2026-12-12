'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { type Provider, PROVIDER_TYPE_LABELS } from '@/lib/admin-providers';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';

/**
 * ACC-15: deactivate or reactivate one airline or hotel, each after a
 * confirmation. A refusal (such as 409, changed meanwhile) stays in the dialog.
 */
export function ProviderRowActions({ provider }: { provider: Provider }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const action = provider.active ? 'deactivate' : 'reactivate';
  const kind = PROVIDER_TYPE_LABELS[provider.type].toLowerCase();

  async function change() {
    setPending(true);
    setActionError(undefined);
    try {
      await api.patch(
        `/admin/providers/${provider.type}/${encodeURIComponent(provider.id)}/${action}`,
      );
      setOpen(false);
      toast(
        provider.active
          ? `${provider.name} is deactivated`
          : `${provider.name} is active again`,
      );
      router.refresh();
    } catch (error) {
      setActionError(toApiError(error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${provider.active ? 'Deactivate' : 'Reactivate'} ${provider.name}`}
        onClick={() => {
          setActionError(undefined);
          setOpen(true);
        }}
      >
        {provider.active ? 'Deactivate' : 'Reactivate'}
      </Button>
      {provider.active ? (
        <ConfirmDialog
          open={open}
          onClose={() => setOpen(false)}
          onConfirm={() => void change()}
          title={`Deactivate ${provider.name}?`}
          description={`The ${kind} is hidden from search and cannot be booked. Confirmed bookings stay valid and nothing is cancelled or refunded. Its moderators keep their accounts. They and the travellers with an upcoming confirmed booking get a notification.`}
          confirmLabel={`Deactivate ${kind}`}
          cancelLabel="Keep active"
          pending={pending}
          error={actionError}
        />
      ) : (
        <ConfirmDialog
          open={open}
          onClose={() => setOpen(false)}
          onConfirm={() => void change()}
          title={`Reactivate ${provider.name}?`}
          description={`The ${kind} shows in search again and can be booked. No notification is sent.`}
          confirmLabel={`Reactivate ${kind}`}
          cancelLabel="Keep deactivated"
          destructive={false}
          pending={pending}
          error={actionError}
        />
      )}
    </>
  );
}
