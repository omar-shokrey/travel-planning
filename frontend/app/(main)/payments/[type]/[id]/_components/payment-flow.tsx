'use client';

import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/choice';
import { Notice } from '@/components/ui/notice';
import { Price } from '@/components/ui/price';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { asSentence } from '@/lib/booking-messages';
import {
  acceptanceLabel,
  bookingApiPath,
  bookingSettled,
  formatCountdown,
  type PaymentKind,
  type PaymentMemory,
  paymentBlocker,
  payLabel,
  recallPayment,
  rememberPayment,
  waitUntil,
} from '@/lib/payment';
import { useSecondsLeft } from '@/lib/use-seconds-left';
import { Checkout } from './checkout';
import { HELD_THING, HoldEnded } from './hold-ended';

type Intent = Schemas['PaymentIntentResponseDto'];

/** `paying`: the card is not paid yet. Then the page waits for the webhook. */
type Stage = 'paying' | 'confirming' | 'delayed';

/** The storage of this tab, or one that keeps nothing when it is blocked. */
function tabMemory(): PaymentMemory {
  try {
    return window.sessionStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}

/**
 * PAY-02 and PAY-01: accept the policies, pay with the card before the hold
 * ends, then wait until the backend has confirmed the booking. The booking is
 * confirmed by the webhook of Stripe and never by this page: it only asks the
 * API until it says so, then reloads the page, which shows the confirmation.
 */
export function PaymentFlow({
  kind,
  bookingId,
  holdExpiresAt,
  policyAcceptedAt,
  total,
  currency,
  alreadyPaid,
  summary,
  policies,
}: {
  kind: PaymentKind;
  bookingId: string;
  holdExpiresAt: string;
  policyAcceptedAt: string | null;
  /** The amount to pay, from the booking, in cents. */
  total: number;
  currency: string;
  /** The booking says "confirmed" but has no reference yet. */
  alreadyPaid: boolean;
  summary: ReactNode;
  policies: ReactNode;
}) {
  const router = useRouter();
  const [accepted, setAccepted] = useState(policyAcceptedAt !== null);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string>();
  const [intent, setIntent] = useState<Intent>();
  const [intentError, setIntentError] = useState<string>();
  // An answer of the API that says the hold is over, before the clock does.
  const [refused, setRefused] = useState(false);
  const [stage, setStage] = useState<Stage>(
    alreadyPaid ? 'confirming' : 'paying',
  );
  const [failure, setFailure] = useState<string>();
  const [retrying, setRetrying] = useState(false);
  // A new key remounts the card form, which needs the new client secret.
  const [attempt, setAttempt] = useState(0);
  const starting = useRef(false);

  const secondsLeft = useSecondsLeft(holdExpiresAt);
  const paid = stage !== 'paying';
  const holdOver = !paid && (refused || secondsLeft === 0);
  const held = HELD_THING[kind];

  /** The API says the hold is over: show it now, and load what is true. */
  function holdEnded() {
    setRefused(true);
    router.refresh();
  }

  /** What a refusal of the payment routes means for the page. */
  function onRefused(error: unknown): void {
    const { status, message } = toApiError(error);
    switch (paymentBlocker(status, message)) {
      case 'paid':
        setStage('confirming');
        return;
      case 'ended':
        holdEnded();
        return;
      case 'policies':
        setAccepted(false);
        setAcceptError(asSentence(message));
        return;
      default:
        setIntentError(asSentence(message));
    }
  }

  async function retry(paymentId: string) {
    setRetrying(true);
    try {
      const { data } = await api.post<Intent>(
        `/payments/${encodeURIComponent(paymentId)}/retry`,
      );
      setIntent(data);
      setFailure(undefined);
      setIntentError(undefined);
      setAttempt((count) => count + 1);
    } catch (error) {
      onRefused(error);
    } finally {
      setRetrying(false);
    }
  }

  async function startPayment() {
    setIntentError(undefined);
    try {
      // The same PaymentIntent comes back while the card is waited for.
      const { data } = await api.post<Intent>('/payments', {
        bookingType: kind,
        bookingId,
      });
      rememberPayment(tabMemory(), kind, bookingId, data.id);
      setIntent(data);
    } catch (error) {
      const { status, message } = toApiError(error);
      if (paymentBlocker(status, message) !== 'failed') {
        onRefused(error);
        return;
      }
      // After a reload: the card failed before, and the API wants a retry.
      const id = recallPayment(tabMemory(), kind, bookingId);
      if (id) await retry(id);
      else {
        setIntentError(
          'Your last card attempt failed and this page cannot continue it. Start the booking again.',
        );
      }
    }
  }

  // An Effect Event reads the newest state, so the effect below does not
  // run again whenever the function above is made anew.
  const startInEffect = useEffectEvent(startPayment);

  // The card form needs a PaymentIntent: it is made as soon as the policies
  // are accepted, on this page or in an earlier visit.
  useEffect(() => {
    if (!accepted || holdOver || paid || intent || starting.current) return;
    starting.current = true;
    void startInEffect().finally(() => {
      starting.current = false;
    });
  }, [accepted, holdOver, paid, intent]);

  // The card was accepted: ask until the webhook confirmed the booking.
  useEffect(() => {
    if (stage !== 'confirming') return;
    const stop = new AbortController();
    const settled = async () => {
      try {
        const { data } = await api.get<{
          status: Schemas['FlightBookingStatus'];
          reference?: string | null;
        }>(bookingApiPath(kind, bookingId));
        return bookingSettled(data);
      } catch {
        // A call that failed is asked again by the next round.
        return false;
      }
    };
    void waitUntil(settled, { signal: stop.signal }).then((done) => {
      if (stop.signal.aborted) return;
      // Reloads the page, which shows the confirmation or what else happened.
      if (done) router.refresh();
      else setStage('delayed');
    });
    return () => stop.abort();
  }, [stage, kind, bookingId, router]);

  async function accept() {
    setAccepting(true);
    setAcceptError(undefined);
    try {
      await api.post(
        `/bookings/${kind}/${encodeURIComponent(bookingId)}/accept-policies`,
        {
          accepted: true,
        },
      );
      setAccepted(true);
    } catch (error) {
      const { status, message } = toApiError(error);
      // A booking that is over is shown as over; any other reason, as text.
      if (paymentBlocker(status, message)) onRefused(error);
      else setAcceptError(asSentence(message));
    } finally {
      setAccepting(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
      <div className="flex min-w-0 flex-col gap-8">
        {summary}
        {policies}
        <Checkbox
          label={acceptanceLabel(kind)}
          // Ticked at once; it goes back if the API refuses.
          checked={accepted || accepting}
          disabled={accepted || accepting || paid || holdOver}
          error={acceptError}
          onChange={(event) => {
            if (event.currentTarget.checked) void accept();
          }}
        />
      </div>

      <aside className="min-w-0">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-section">Payment</h2>
            <Badge tone="info">Stripe test mode</Badge>
          </div>

          {!paid && (
            <p role="timer" className="text-text-2">
              {held === 'seats' ? 'Seats' : 'Rooms'} held for{' '}
              <span className="font-semibold text-text tabular-nums">
                {secondsLeft === null ? '…' : formatCountdown(secondsLeft)}
              </span>
              {secondsLeft !== null && secondsLeft > 0 && secondsLeft <= 60 && (
                <span> (less than a minute left)</span>
              )}
            </p>
          )}

          <div className="flex items-baseline justify-between gap-4 border-t border-border-soft pt-4">
            <span>Total</span>
            <Price
              amount={total}
              currency={currency}
              className="text-section"
            />
          </div>

          {paid ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <LoaderCircle
                  className={
                    stage === 'confirming'
                      ? 'mt-0.5 size-5 shrink-0 animate-spin'
                      : 'mt-0.5 size-5 shrink-0'
                  }
                  aria-hidden
                />
                <p role="status">
                  Payment received, confirming your booking…
                  <span className="block text-text-2">
                    This takes a few seconds. Do not pay again.
                  </span>
                </p>
              </div>
              {stage === 'delayed' && (
                <Button onClick={() => setStage('confirming')}>Refresh</Button>
              )}
            </div>
          ) : holdOver ? (
            <>
              <Button disabled>{payLabel(total, currency)}</Button>
              <HoldEnded kind={kind} />
            </>
          ) : !accepted ? (
            <>
              <p className="text-text-2">
                Accept the policies to pay for this booking.
              </p>
              <Button disabled>{payLabel(total, currency)}</Button>
            </>
          ) : intentError ? (
            <>
              <Notice tone="danger">{intentError}</Notice>
              <Button onClick={() => void startPayment()}>Try again</Button>
            </>
          ) : !intent ? (
            <p role="status" className="flex items-center gap-2 text-text-2">
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              Preparing the payment…
            </p>
          ) : (
            <Checkout
              key={attempt}
              clientSecret={intent.clientSecret}
              amount={intent.amount}
              currency={intent.currency}
              failure={failure}
              retrying={retrying}
              onPaid={() => setStage('confirming')}
              onFailed={setFailure}
              onRetry={() => void retry(intent.id)}
            />
          )}

          {!paid && !holdOver && (
            <p className="text-small text-text-2">
              Demo card: 4242 4242 4242 4242, any future date, any CVC. A
              declined card: 4000 0000 0000 0002.
            </p>
          )}
        </Card>
      </aside>
    </div>
  );
}
