'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';

/**
 * One request of a button or a confirmation: shows its spinner, refreshes the
 * page and says so when it worked, and keeps the API's message when not.
 */
export function useAction() {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function run(send: () => Promise<unknown>, done: string) {
    setPending(true);
    setError(undefined);
    try {
      await send();
      toast(done);
      router.refresh();
      return true;
    } catch (failure) {
      setError(toApiError(failure).message);
      return false;
    } finally {
      setPending(false);
    }
  }

  return { run, pending, error, clearError: () => setError(undefined) };
}
