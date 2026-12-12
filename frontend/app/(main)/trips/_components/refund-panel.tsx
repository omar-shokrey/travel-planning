import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Price } from '@/components/ui/price';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Schemas } from '@/lib/api/types';
import { refundExplanation } from '@/lib/booking-details';
import { Fact } from './fact';

/**
 * What happened to a cancelled booking and its money (PAY-03). The panel is
 * there whenever there is a refund, also one of a payment that came too late.
 */
export function RefundPanel({
  refund,
  cancelled,
  noRefund,
}: {
  refund: Schemas['RefundSummaryDto'] | null;
  /** Who cancelled it and when, if it was cancelled. */
  cancelled?: ReactNode;
  /** Why a cancelled booking shows no refund. */
  noRefund: string;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-section">
          {cancelled ? 'Cancellation' : 'Refund'}
        </h2>
        {refund && <StatusBadge status={refund.status} />}
      </div>
      {cancelled && <p>{cancelled}</p>}
      {refund ? (
        <>
          <p>{refundExplanation(refund.status)}</p>
          <dl className="grid grid-cols-2 gap-4">
            <Fact label="Refund amount">
              <Price amount={refund.amount} currency={refund.currency} />
            </Fact>
            <Fact label="Share of the payment">{refund.refundPercent}%</Fact>
          </dl>
        </>
      ) : (
        <p>{noRefund}</p>
      )}
    </Card>
  );
}
