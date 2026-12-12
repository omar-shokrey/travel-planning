'use client';

import { Download } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import { eTicketFileName } from '@/lib/booking-details';

/**
 * FLT-23: downloads the e-ticket. It goes through `api` and not a plain link,
 * so an expired access token is renewed first.
 */
export function DownloadETicket({
  bookingId,
  reference,
}: {
  bookingId: string;
  reference: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function download() {
    setPending(true);
    try {
      const { data, headers } = await api.get<Blob>(
        `/flight-bookings/${encodeURIComponent(bookingId)}/e-ticket`,
        { responseType: 'blob' },
      );
      const disposition: unknown = headers['content-disposition'];
      save(
        data,
        eTicketFileName(
          typeof disposition === 'string' ? disposition : null,
          reference,
        ),
      );
    } catch (failure) {
      const { status, message } = toApiError(failure);
      // The API's reason is inside the blob, where `toApiError` cannot read it.
      // A 409 has one meaning here: the booking is no longer confirmed.
      const changed = status === 409;
      toast(
        `The e-ticket was not downloaded. ${changed ? 'Only a confirmed booking has an e-ticket.' : message}`,
        'error',
      );
      if (changed) router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <Button onClick={() => void download()} loading={pending}>
      {!pending && <Download className="size-4" aria-hidden />}
      Download e-ticket
    </Button>
  );
}

function save(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Not at once: some browsers read the file only after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
