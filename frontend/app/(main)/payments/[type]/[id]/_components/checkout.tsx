'use client';

import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { useEffect, useEffectEvent, useState } from 'react';
import { type SubmitEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { isPaidIntent, payLabel } from '@/lib/payment';
import { getStripe, stripeAppearance } from '@/lib/stripe';

interface CheckoutProps {
  /** Given to Stripe Elements. It is secret: never shown, never logged. */
  clientSecret: string;
  amount: number;
  currency: string;
  /** Stripe's message about the card that was refused, until the retry. */
  failure: string | undefined;
  retrying: boolean;
  /** The card was accepted: now the webhook has to confirm the booking. */
  onPaid: () => void;
  onFailed: (message: string) => void;
  onRetry: () => void;
}

/**
 * The card form of Stripe (PAY-01). The card is typed into Stripe's own frame
 * and goes to Stripe only: no card number passes through this code or the API.
 */
export function Checkout({ clientSecret, ...props }: CheckoutProps) {
  const [stripe] = useState(getStripe);
  const [appearance] = useState(() => stripeAppearance(document.body));

  if (!stripe) {
    return (
      <Notice tone="danger">
        Card payments are not set up here: the Stripe test key is missing.
      </Notice>
    );
  }
  return (
    <Elements stripe={stripe} options={{ clientSecret, appearance }}>
      <CardForm clientSecret={clientSecret} {...props} />
    </Elements>
  );
}

function CardForm({
  clientSecret,
  amount,
  currency,
  failure,
  retrying,
  onPaid,
  onFailed,
  onRetry,
}: CheckoutProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [paying, setPaying] = useState(false);
  const [loadError, setLoadError] = useState<string>();

  // A reload, or the return from a bank page, can bring a PaymentIntent that
  // Stripe has already paid. It is not paid twice: the page only waits for the
  // booking, as it does after a payment made here.
  const alreadyPaid = useEffectEvent(onPaid);
  useEffect(() => {
    if (!stripe) return;
    let current = true;
    stripe
      .retrievePaymentIntent(clientSecret)
      .then(({ paymentIntent }) => {
        if (current && paymentIntent && isPaidIntent(paymentIntent.status))
          alreadyPaid();
      })
      // The form works without this check; the API refuses a second payment.
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [stripe, clientSecret]);

  async function pay(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements || paying || failure) return;
    setPaying(true);
    const { error } = await stripe.confirmPayment({
      elements,
      // A card needs no redirect. A method that does comes back to this page,
      // which then finds the booking paid and waits for its confirmation.
      redirect: 'if_required',
      confirmParams: { return_url: window.location.href },
    });
    if (!error) {
      // Stays "paying": the page moves on to waiting for the webhook.
      onPaid();
      return;
    }
    setPaying(false);
    // A field that is empty or wrong is shown by Stripe next to the field, and
    // the same card may be corrected. Any other error is a payment that failed.
    if (error.type !== 'validation_error') {
      onFailed(error.message ?? 'Your card was not accepted.');
    }
  }

  return (
    <form onSubmit={(event) => void pay(event)} className="flex flex-col gap-4">
      <PaymentElement
        onReady={() => setReady(true)}
        onLoadError={() =>
          setLoadError(
            'The card form could not be loaded. Check your connection and reload the page.',
          )
        }
      />
      {loadError && <Notice tone="danger">{loadError}</Notice>}
      {failure && <Notice tone="danger">{failure}</Notice>}
      {failure ? (
        <Button type="button" loading={retrying} onClick={onRetry}>
          Try again
        </Button>
      ) : (
        <Button
          type="submit"
          loading={paying}
          disabled={!stripe || !elements || !ready}
        >
          {payLabel(amount, currency)}
        </Button>
      )}
    </form>
  );
}
