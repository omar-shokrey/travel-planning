'use client';

import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/auth-provider';

/** Logs out, then opens `path`. When it fails, the person is told and stays. */
export function useLogout(path: string): () => Promise<void> {
  const { logout } = useAuth();
  const router = useRouter();
  const toast = useToast();

  return async () => {
    try {
      await logout();
    } catch {
      toast('You could not be logged out. Try again.', 'error');
      return;
    }
    router.replace(path);
    // Forgets pages that were loaded for the old user.
    router.refresh();
  };
}
