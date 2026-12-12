'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';

/** BLG-04: delete one of my posts after a confirmation. */
export function DeletePost({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function remove() {
    setPending(true);
    setError(undefined);
    try {
      await api.delete(`/posts/${encodeURIComponent(id)}`);
      setOpen(false);
      toast('Post deleted');
      router.refresh();
    } catch (failure) {
      setError(toApiError(failure).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
      >
        Delete<span className="sr-only"> {title}</span>
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => void remove()}
        title={`Delete “${title}”?`}
        description="Its photos, comments and likes are deleted too. This cannot be undone."
        confirmLabel="Delete post"
        cancelLabel="Keep post"
        pending={pending}
        error={error}
      />
    </>
  );
}
