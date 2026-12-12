'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';

/**
 * BLG-04: publish a draft as it is. A draft cannot be opened in the editor
 * (the API does not read drafts back), so this is how it goes live; after
 * that it can be edited.
 */
export function PublishDraft({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function publish() {
    setPending(true);
    try {
      const body: Schemas['UpdatePostDto'] = { status: 'published' };
      await api.patch(`/posts/${encodeURIComponent(id)}`, body);
      toast('Post published');
      router.refresh();
    } catch (failure) {
      toast(toApiError(failure).message, 'error');
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      onClick={() => void publish()}
    >
      Publish<span className="sr-only"> {title}</span>
    </Button>
  );
}
