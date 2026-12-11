'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';

/** ITN-03: delete one of my itineraries after a confirmation. */
export function DeleteItinerary({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function remove() {
    setPending(true);
    setError(undefined);
    try {
      await api.delete(`/itineraries/${encodeURIComponent(id)}`);
      setOpen(false);
      toast('Itinerary deleted');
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
        className="self-start"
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
        description="Its days, activities, budgets and transport costs are deleted too. This cannot be undone."
        confirmLabel="Delete itinerary"
        cancelLabel="Keep itinerary"
        pending={pending}
        error={error}
      />
    </>
  );
}
