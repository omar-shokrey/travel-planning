'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { loginPath } from '@/lib/auth/next-path';

/**
 * ITN-21: copy the itinerary into mine and open the copy's editor. A guest
 * logs in first and comes back here (ACC-10).
 */
export function CloneButton({
  itineraryId,
  path,
  signedIn,
}: {
  itineraryId: string;
  path: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function clone() {
    if (!signedIn) {
      router.push(loginPath(path));
      return;
    }
    setPending(true);
    try {
      const { data } = await api.post<Schemas['ItineraryDetailResponseDto']>(
        `/itineraries/${encodeURIComponent(itineraryId)}/clone`,
      );
      toast('Copied to your itineraries');
      router.push(`/itineraries/${data.id}/edit`);
    } catch (error) {
      toast(toApiError(error).message, 'error');
      setPending(false);
    }
  }

  return (
    <Button loading={pending} onClick={() => void clone()}>
      Copy to my itineraries
    </Button>
  );
}
