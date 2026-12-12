'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { passengerListFileName } from '@/lib/airline-flight-bookings';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';

/**
 * FLT-29: downloads the passenger list. It goes through `api` and not a plain
 * link, so an expired access token is renewed first. The file is a `Blob`: its
 * bytes are saved as the API sent them, with the mark Excel needs for accents.
 */
export function ExportPassengers({
  flightId,
  flightNumber,
  departureDateLocal,
}: {
  flightId: string;
  flightNumber: string;
  departureDateLocal: string;
}) {
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function download() {
    setPending(true);
    try {
      const { data, headers } = await api.get<Blob>(
        `/flights/${encodeURIComponent(flightId)}/passengers/export`,
        { responseType: 'blob' },
      );
      const disposition: unknown = headers['content-disposition'];
      save(
        data,
        passengerListFileName(
          typeof disposition === 'string' ? disposition : null,
          { flightNumber, departureDateLocal },
        ),
      );
    } catch (error) {
      toast(
        `The passenger list was not downloaded. ${toApiError(error).message}`,
        'error',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Button onClick={download} loading={pending}>
      {!pending && <Download className="size-4" aria-hidden />}
      Export passenger list (CSV)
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
