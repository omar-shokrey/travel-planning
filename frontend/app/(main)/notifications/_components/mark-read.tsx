'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import { announceUnreadChanged } from '@/lib/unread-changed';

/** Sends one request at a time, then reads the page and the bell again. */
function useMarkRead(path: string, done?: string) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function run() {
    if (pending) return;
    setPending(true);
    try {
      await api.patch(path);
      announceUnreadChanged();
      if (done) toast(done);
      router.refresh();
    } catch (error) {
      toast(toApiError(error).message, 'error');
    } finally {
      setPending(false);
    }
  }

  return { pending, run };
}

export function MarkReadButton({ id }: { id: string }) {
  const { pending, run } = useMarkRead(
    `/notifications/${encodeURIComponent(id)}/read`,
  );

  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() => void run()}
      className="shrink-0 self-start md:self-center"
    >
      Mark as read
    </Button>
  );
}

export function MarkAllReadButton() {
  const { pending, run } = useMarkRead(
    '/notifications/read-all',
    'All notifications marked as read',
  );

  return (
    <Button variant="secondary" loading={pending} onClick={() => void run()}>
      Mark all as read
    </Button>
  );
}
