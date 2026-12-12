'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';
import { PasswordInput } from './password-input';

type Open = 'suspend' | 'reactivate' | 'reset' | null;

interface Account {
  id: string;
  name: string;
  status: Schemas['UserStatus'];
}

/**
 * ACC-15, ACC-16 (suspend, reactivate) and ACC-07a (reset the password) for
 * one user or moderator. The page shows it only for those accounts.
 */
export function AccountRowActions({ account }: { account: Account }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState<Open>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const id = encodeURIComponent(account.id);

  function show(next: Open) {
    setActionError(undefined);
    setOpen(next);
  }

  /** Suspends or reactivates; a refusal (such as 409) stays in the dialog. */
  async function setStatus(action: 'suspend' | 'reactivate', done: string) {
    setPending(true);
    setActionError(undefined);
    try {
      await api.patch(`/admin/accounts/${id}/${action}`);
      setOpen(null);
      toast(done);
      router.refresh();
    } catch (error) {
      setActionError(toApiError(error).message);
    } finally {
      setPending(false);
    }
  }

  const reset = useApiForm(async (data) => {
    const body: Schemas['ResetPasswordDto'] = {
      temporaryPassword: textOf(data, 'temporaryPassword'),
    };
    await api.post(`/admin/users/${id}/reset-password`, body);
    setOpen(null);
    toast(
      `Password of ${account.name} reset. Give them the temporary password; they must change it at their next login.`,
    );
    router.refresh();
  });

  return (
    <div className="flex flex-col items-start gap-1">
      {account.status === 'active' && (
        <Button variant="ghost" size="sm" onClick={() => show('suspend')}>
          Suspend
        </Button>
      )}
      {account.status === 'suspended' && (
        <Button variant="ghost" size="sm" onClick={() => show('reactivate')}>
          Reactivate
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="whitespace-nowrap"
        onClick={() => show('reset')}
      >
        Reset password
      </Button>

      <ConfirmDialog
        open={open === 'suspend'}
        onClose={() => setOpen(null)}
        onConfirm={() =>
          void setStatus('suspend', `${account.name} is suspended`)
        }
        title={`Suspend ${account.name}?`}
        description="They are logged out at once and cannot log in until you reactivate the account. Their bookings stay valid and their posts and reviews stay visible."
        confirmLabel="Suspend account"
        cancelLabel="Keep active"
        pending={pending}
        error={actionError}
      />

      <ConfirmDialog
        open={open === 'reactivate'}
        onClose={() => setOpen(null)}
        onConfirm={() =>
          void setStatus('reactivate', `${account.name} is active again`)
        }
        title={`Reactivate ${account.name}?`}
        description="They can log in again. Sessions ended by the suspension stay ended, so they log in once more."
        confirmLabel="Reactivate account"
        cancelLabel="Keep suspended"
        destructive={false}
        pending={pending}
        error={actionError}
      />

      <Dialog
        open={open === 'reset'}
        onClose={() => setOpen(null)}
        title={`Reset the password of ${account.name}?`}
        description="They are logged out at once. Give them this temporary password: they must change it at their next login."
        dismissible={!reset.pending}
      >
        {/* Mounted only while open, so the typed password is gone after it closes. */}
        {open === 'reset' && (
          <form onSubmit={reset.onSubmit} className="flex flex-col gap-4">
            {reset.error && <Notice tone="danger">{reset.error}</Notice>}
            <Field
              label="Temporary password"
              hint="At least 8 characters, with a letter and a digit."
              error={reset.fieldErrors.temporaryPassword}
            >
              {(control) => (
                <PasswordInput
                  {...control}
                  name="temporaryPassword"
                  minLength={8}
                />
              )}
            </Field>
            <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
              <Button
                variant="secondary"
                onClick={() => setOpen(null)}
                disabled={reset.pending}
              >
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={reset.pending}>
                Reset password
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
