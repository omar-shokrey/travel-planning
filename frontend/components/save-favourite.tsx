'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { FavouriteButton } from '@/components/ui/favourite-button';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { loginPath } from '@/lib/auth/next-path';
import type { SavedState } from '@/lib/favourites';

/**
 * BON-02: the heart of a hotel or public itinerary page. It changes at once
 * and changes back if the API refuses. `saved` and `favouriteId` come from
 * `loadSavedState()`. A guest goes to the login page and comes back to `path`.
 */
export function SaveFavourite({
  targetType,
  targetId,
  itemName,
  path,
  signedIn,
  ...initial
}: Schemas['AddFavouriteDto'] &
  SavedState & { itemName: string; path: string; signedIn: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [saved, setSaved] = useState(initial.saved);
  const [favouriteId, setFavouriteId] = useState(initial.favouriteId);
  // One request at a time. The button is not disabled, so it keeps the focus.
  const busy = useRef(false);

  async function toggle() {
    if (!signedIn) {
      router.push(loginPath(path));
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setSaved(favouriteId === null);
    try {
      if (favouriteId === null) {
        const body: Schemas['AddFavouriteDto'] = { targetType, targetId };
        const { data } = await api.post<Schemas['FavouriteResponseDto']>(
          '/favourites',
          body,
        );
        setFavouriteId(data.id);
      } else {
        await unsave(favouriteId);
        setFavouriteId(null);
      }
      // The browser keeps visited pages for the back button, with the heart
      // as it was before this click.
      router.refresh();
    } catch (error) {
      setSaved(favouriteId !== null);
      toast(toApiError(error).message, 'error');
    } finally {
      busy.current = false;
    }
  }

  return (
    <FavouriteButton
      saved={saved}
      itemName={itemName}
      onClick={() => void toggle()}
    />
  );
}

async function unsave(favouriteId: string): Promise<void> {
  try {
    await api.delete(`/favourites/${encodeURIComponent(favouriteId)}`);
  } catch (error) {
    // 404: it was already removed, in another tab for example.
    if (toApiError(error).status !== 404) throw error;
  }
}
