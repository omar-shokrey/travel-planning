import { useAuth } from '@/context/auth-provider';

/**
 * "Try again" for an `error.tsx`. When the API did not answer, the page is not
 * the only thing that failed: nobody knows who is logged in either. So it asks
 * that again too, or the header would go on showing a guest.
 */
export function useRetry(retry: () => void): () => void {
  const { refresh } = useAuth();

  return () => {
    // Still no answer: the page says so itself.
    refresh().catch(() => undefined);
    retry();
  };
}
