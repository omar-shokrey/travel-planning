import { ArrowLeft } from 'lucide-react';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Schemas } from '@/lib/api/types';

/** The top of both details pages: what it is, its reference, state and total. */
export function BookingHeader({
  title,
  reference,
  status,
  total,
  currency,
}: {
  /** "Flight booking" or "Hotel stay". */
  title: string;
  reference: string | null | undefined;
  status: Schemas['FlightBookingStatus'] | Schemas['HotelBookingStatus'];
  total: number;
  currency: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <LinkButton href="/trips" variant="ghost" className="-ml-6 self-start">
        <ArrowLeft className="size-4" aria-hidden />
        All trips
      </LinkButton>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-page-title">{title}</h1>
          <p className="text-text-2">
            {reference ? (
              <>
                Reference{' '}
                <span className="font-semibold text-text">{reference}</span>
              </>
            ) : (
              'Not confirmed yet'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={status} />
          <Price amount={total} currency={currency} className="text-section" />
        </div>
      </header>
    </div>
  );
}
