import { CircleCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { DownloadETicket } from '@/app/(main)/trips/_components/download-e-ticket';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import {
  flightBookingPageHref,
  hotelBookingPageHref,
} from '@/lib/booking-details';
import type { PaymentKind } from '@/lib/payment';

/**
 * FLT-23 and HTL-17: after the payment was verified, the reference, what was
 * booked, the total that was paid and, for flights, the e-ticket (PDF). Also
 * what a visitor sees when they open the payment page of a paid booking.
 */
export function Confirmation({
  kind,
  bookingId,
  reference,
  total,
  currency,
  summary,
}: {
  kind: PaymentKind;
  bookingId: string;
  reference: string;
  total: number;
  currency: string;
  summary: ReactNode;
}) {
  const detailsHref =
    kind === 'flight'
      ? flightBookingPageHref(bookingId)
      : hotelBookingPageHref(bookingId);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-gutter py-8">
      <header className="flex items-start gap-3">
        <CircleCheck
          className="mt-1 size-7 shrink-0 text-success"
          aria-hidden
        />
        <div className="flex flex-col gap-2">
          <h1 className="text-page-title">Booking confirmed</h1>
          <p className="text-text-2">
            Your booking reference is{' '}
            <span className="font-semibold text-text break-all">
              {reference}
            </span>
            . Keep it for check-in and for any question.
          </p>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0">{summary}</div>
        <aside className="min-w-0">
          <Card className="flex flex-col gap-4">
            <h2 className="text-section">Paid</h2>
            <div className="flex items-baseline justify-between gap-4">
              <span>Total paid</span>
              <Price
                amount={total}
                currency={currency}
                className="text-section"
              />
            </div>
            {kind === 'flight' ? (
              <>
                <DownloadETicket bookingId={bookingId} reference={reference} />
                <LinkButton href={detailsHref} variant="secondary">
                  View booking
                </LinkButton>
              </>
            ) : (
              <LinkButton href={detailsHref}>View booking</LinkButton>
            )}
            <LinkButton href="/trips" variant="ghost">
              All trips
            </LinkButton>
          </Card>
        </aside>
      </div>
    </div>
  );
}
