import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { type PaymentKind, searchHref } from '@/lib/payment';

/** What is held until the end of the countdown, and what is then released. */
export const HELD_THING = { flight: 'seats', hotel: 'rooms' } as const;

/** The hold ended while the page was open (PAY-01): payment is no longer possible. */
export function HoldEnded({ kind }: { kind: PaymentKind }) {
  return (
    <div className="flex flex-col gap-4">
      <Notice tone="danger">
        Your hold has ended. The {HELD_THING[kind]} were released, so this
        booking can no longer be paid.
      </Notice>
      <LinkButton href={searchHref(kind)} variant="secondary">
        {kind === 'flight' ? 'Search flights' : 'Search hotels'}
      </LinkButton>
    </div>
  );
}
