'use client';

import { type SubmitEvent, useRef, useState } from 'react';
import { type ApiError, toApiError } from './api/api-error';

/** The text of a field, or "" when the form has no such field. */
export function textOf(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === 'string' ? value : '';
}

/**
 * A form that is sent to the API: one request at a time, and the errors of the
 * API next to their fields (GEN-02). What was typed stays in the form.
 *
 *   const { onSubmit, pending, error, fieldErrors } = useApiForm(save);
 */
export function useApiForm(send: (data: FormData) => Promise<void>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError>();
  const sending = useRef(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const form = event.currentTarget;
    sending.current = true;
    setPending(true);
    setError(undefined);
    try {
      await send(new FormData(form));
    } catch (failure) {
      setError(toApiError(failure));
      // After the errors are on the page: go to the first wrong field.
      requestAnimationFrame(() =>
        form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  const fieldErrors = error?.fieldErrors ?? {};
  return {
    onSubmit,
    pending,
    fieldErrors,
    /** The message for the whole form. Empty when the fields say it all. */
    error: Object.keys(fieldErrors).length > 0 ? undefined : error?.message,
  };
}
