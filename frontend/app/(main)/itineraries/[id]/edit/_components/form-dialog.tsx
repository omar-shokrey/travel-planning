'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { useApiForm } from '@/lib/use-api-form';

/**
 * A button that opens a form in a dialog. `send` posts the form; on success
 * the dialog closes and the page is read again. Errors stay in the dialog,
 * each under its field.
 */
export function FormDialog({
  trigger,
  triggerLabel,
  triggerVariant = 'ghost',
  title,
  description,
  submitLabel,
  done,
  send,
  children,
}: {
  trigger: string;
  /** A fuller name for a screen reader, when the trigger text is short. */
  triggerLabel?: string;
  triggerVariant?: 'primary' | 'secondary' | 'ghost';
  title: string;
  description?: string;
  submitLabel: string;
  done: string;
  send: (data: FormData) => Promise<unknown>;
  children: (errors: Record<string, string>) => ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  // A new key starts the form again each time the dialog opens.
  const [round, setRound] = useState(0);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    await send(data);
    setOpen(false);
    toast(done);
    router.refresh();
  });

  return (
    <>
      <Button
        variant={triggerVariant}
        size={triggerVariant === 'ghost' ? 'sm' : 'md'}
        aria-label={triggerLabel}
        onClick={() => {
          setRound((now) => now + 1);
          setOpen(true);
        }}
      >
        {trigger}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        description={description}
        dismissible={!pending}
      >
        <form key={round} onSubmit={onSubmit} className="flex flex-col gap-4">
          {error && <Notice tone="danger">{error}</Notice>}
          {children(fieldErrors)}
          <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
            <Button
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
