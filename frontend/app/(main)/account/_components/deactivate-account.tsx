'use client';

import { type SubmitEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { useLogout } from '@/lib/use-logout';

/**
 * ACC-12. The password is typed first, then the dialog asks once more. The API
 * clears the cookies itself; the logout then clears what the browser knows.
 */
export function DeactivateAccount() {
  const logout = useLogout('/');
  const passwordRef = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [passwordError, setPasswordError] = useState<string>();
  const [dialogError, setDialogError] = useState<string>();

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(undefined);
    setDialogError(undefined);
    setAsking(true);
  }

  async function deactivate() {
    setPending(true);
    setDialogError(undefined);
    const body: Schemas['DeactivateAccountDto'] = {
      currentPassword: passwordRef.current?.value ?? '',
    };
    try {
      await api.delete('/users/me', { data: body });
    } catch (failure) {
      const error = toApiError(failure);
      setPending(false);
      if (error.status === 400) {
        // A wrong password: it is fixed in the form, not in the dialog.
        setAsking(false);
        setPasswordError(error.fieldErrors.currentPassword ?? error.message);
        requestAnimationFrame(() => passwordRef.current?.focus());
        return;
      }
      setDialogError(error.message);
      return;
    }
    setAsking(false);
    await logout();
  }

  return (
    <>
      <p className="text-text-2">
        You will no longer be able to log in, and your posts and public
        itineraries will be hidden. You cannot undo this. It is not possible
        while you have an upcoming confirmed booking.
      </p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Current password" error={passwordError}>
          {(control) => (
            <Input
              {...control}
              ref={passwordRef}
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              maxLength={72}
            />
          )}
        </Field>
        <Button type="submit" variant="danger" className="self-start">
          Deactivate account
        </Button>
      </form>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={() => void deactivate()}
        title="Deactivate your account?"
        description="You will be logged out and cannot log in again. This cannot be undone."
        confirmLabel="Deactivate account"
        cancelLabel="Keep account"
        pending={pending}
        error={dialogError}
      />
    </>
  );
}
