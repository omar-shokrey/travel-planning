'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type MouseEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Favourite } from '@/lib/favourites';
import { useRemovedToast } from './removed-toast';

/**
 * BON-02: takes one favourite off the list, without a question first because
 * it can be undone. An icon on a photo; a text button on a card without one.
 */
export function RemoveFavourite({
  favourite: { id, targetType, targetId, available },
  name,
}: {
  favourite: Favourite;
  name: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const showRemoved = useRemovedToast();
  const [pending, setPending] = useState(false);

  async function remove(event: MouseEvent<HTMLButtonElement>) {
    // Read before the button is disabled, which takes the focus away.
    const byKeyboard = event.currentTarget.matches(':focus-visible');
    setPending(true);
    try {
      await api.delete(`/favourites/${encodeURIComponent(id)}`);
      showRemoved({
        // Only what is still public can be saved again.
        target: available ? { targetType, targetId } : null,
        focusUndo: byKeyboard,
      });
    } catch (error) {
      const failure = toApiError(error);
      // 404: it was already removed, in another tab for example.
      if (failure.status !== 404) {
        toast(failure.message, 'error');
        setPending(false);
        return;
      }
    }
    // Still pending: the button goes away with its card.
    router.refresh();
  }

  if (!available) {
    return (
      <Button
        variant="secondary"
        size="sm"
        loading={pending}
        onClick={(event) => void remove(event)}
      >
        Remove<span className="sr-only"> {name}</span>
      </Button>
    );
  }
  return (
    <IconButton
      variant="raised"
      label={`Remove ${name} from favourites`}
      disabled={pending}
      onClick={(event) => void remove(event)}
    >
      <Trash2 className="size-5" aria-hidden />
    </IconButton>
  );
}
