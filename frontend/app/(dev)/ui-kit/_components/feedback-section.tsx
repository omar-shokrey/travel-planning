'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const FAKE_REQUEST_MS = 1500;

export function FeedbackSection() {
  const toast = useToast();
  const [open, setOpen] = useState<'form' | 'confirm' | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  // The first try fails and the second one works, to show both states.
  function cancelBooking() {
    setPending(true);
    setTimeout(() => {
      setPending(false);
      if (!error) {
        setError('The booking could not be cancelled. Try again.');
        return;
      }
      setError(undefined);
      setOpen(null);
      toast('Booking cancelled');
    }, FAKE_REQUEST_MS);
  }

  function close() {
    setError(undefined);
    setOpen(null);
  }

  return (
    <section aria-labelledby="feedback" className="flex flex-col gap-8">
      <h2 id="feedback" className="text-section">
        Dialogs and messages
      </h2>
      <div className="flex flex-wrap gap-4">
        <Button variant="secondary" onClick={() => setOpen('form')}>
          Open dialog
        </Button>
        <Button variant="secondary" onClick={() => setOpen('confirm')}>
          Open confirmation
        </Button>
        <Button variant="secondary" onClick={() => toast('Changes saved')}>
          Show message
        </Button>
        <Button
          variant="secondary"
          onClick={() => toast('The file could not be uploaded', 'error')}
        >
          Show error message
        </Button>
      </div>

      <Dialog
        open={open === 'form'}
        onClose={close}
        title="Rename itinerary"
        description="Everyone who can see the itinerary sees the new name."
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                close();
                toast('Itinerary renamed');
              }}
            >
              Save name
            </Button>
          </>
        }
      >
        <Field label="Name">
          {(control) => <Input {...control} defaultValue="Spring in Paris" />}
        </Field>
      </Dialog>

      <ConfirmDialog
        open={open === 'confirm'}
        onClose={close}
        onConfirm={cancelBooking}
        title="Cancel this booking?"
        description="Your seats are released. You cannot undo this."
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        pending={pending}
        error={pending ? undefined : error}
      />
    </section>
  );
}
