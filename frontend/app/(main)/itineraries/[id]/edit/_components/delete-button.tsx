'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { api } from '@/lib/api/client';
import { useAction } from './use-action';

/** A delete button that asks first: an activity, a budget, a cost, a day. */
export function DeleteButton({
  url,
  what,
  label,
  description,
}: {
  /** The API path to DELETE. */
  url: string;
  /** What it is, for the dialog: "this activity". */
  what: string;
  /** The button's name for a screen reader: "Delete Museum visit". */
  label: string;
  description?: string;
}) {
  const [open, setOpen] = useState(false);
  const action = useAction();

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label={label}
        onClick={() => {
          action.clearError();
          setOpen(true);
        }}
      >
        Delete
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={async () => {
          if (await action.run(() => api.delete(url), 'Deleted'))
            setOpen(false);
        }}
        title={`Delete ${what}?`}
        description={description ?? 'This cannot be undone.'}
        confirmLabel="Delete"
        cancelLabel="Keep it"
        pending={action.pending}
        error={action.error}
      />
    </>
  );
}
