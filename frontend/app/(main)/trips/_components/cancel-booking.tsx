'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import {
  type CancellationPreview,
  cancellationQuote,
} from '@/lib/booking-details';

const KINDS = {
  flight: {
    path: '/flight-bookings',
    event: 'departure',
    whole: 'The whole booking is cancelled, with every flight and passenger.',
  },
  hotel: {
    path: '/hotel-bookings',
    event: 'check-in',
    whole: 'The whole booking is cancelled, with every room.',
  },
} as const;

/**
 * FLT-26 and HTL-21: first the refund the API would give now, then the
 * cancellation with exactly that percentage. When the refund changed in
 * between (409), the new one is shown and has to be confirmed again.
 */
export function CancelBooking({
  kind,
  bookingId,
}: {
  kind: keyof typeof KINDS;
  bookingId: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const button = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState<CancellationPreview>();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const { path, event, whole } = KINDS[kind];
  const url = `${path}/${encodeURIComponent(bookingId)}/cancel`;

  /** Reads the refund again. False when it cannot be cancelled any more. */
  async function loadPreview(): Promise<boolean> {
    try {
      const { data } = await api.get<CancellationPreview>(url);
      setPreview(data);
      return true;
    } catch (failure) {
      const { status, message } = toApiError(failure);
      setOpen(false);
      toast(message, 'error');
      // The booking changed since this page was made: show it as it is now.
      if (status === 409 || status === 404) router.refresh();
      return false;
    }
  }

  async function start() {
    setLoading(true);
    setError(undefined);
    const allowed = await loadPreview();
    // The loading button was disabled and lost the focus. It gets it back
    // before the dialog opens, because that is where closing returns to.
    flushSync(() => setLoading(false));
    button.current?.focus();
    if (allowed) setOpen(true);
  }

  async function cancel() {
    if (pending || !preview) return;
    setPending(true);
    setError(undefined);
    try {
      await api.post(url, { expectedRefundPercent: preview.refundPercent });
      setOpen(false);
      toast('Booking cancelled');
      router.refresh();
    } catch (failure) {
      const { status, message } = toApiError(failure);
      if (status !== 409) setError(message);
      else if (await loadPreview())
        setError(
          'The booking or its refund changed. Check the refund above, then confirm again.',
        );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        ref={button}
        variant="secondary"
        onClick={() => void start()}
        loading={loading}
      >
        Cancel booking
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => void cancel()}
        title="Cancel this booking?"
        description={
          preview
            ? `${cancellationQuote(preview, event)} ${whole} This cannot be undone.`
            : ''
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        pending={pending}
        error={error}
      />
    </>
  );
}
