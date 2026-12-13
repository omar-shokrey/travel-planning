import { type Appearance, loadStripe, type Stripe } from '@stripe/stripe-js';

/**
 * The publishable key of Stripe test mode. It is public by design: the browser
 * needs it to talk to Stripe. Only a test key is accepted (PAY-01), so a live
 * key put here by mistake is ignored, and so is the placeholder of
 * `.env.example`. `process.env.NEXT_PUBLIC_...` must be written out in full:
 * Next.js replaces that text when it builds.
 */
export function stripePublishableKey(
  value: string | undefined = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
): string | null {
  const key = value?.trim() ?? '';
  return /^pk_test_[A-Za-z0-9]+$/.test(key) ? key : null;
}

let stripe: Promise<Stripe | null> | undefined;

/**
 * Stripe.js, loaded once for the tab and only when a payment starts, so no
 * other page downloads it. `null` when no test key is set. Card details are
 * typed into Stripe's own frames and never reach our code or our API.
 */
export function getStripe(): Promise<Stripe | null> | null {
  const key = stripePublishableKey();
  if (!key) return null;
  stripe ??= loadStripe(key);
  return stripe;
}

/** The design tokens of `app/globals.css` that Stripe's frames are drawn with. */
const TOKENS = {
  colorBackground: '--surface',
  colorText: '--text',
  colorTextSecondary: '--text-2',
  colorPrimary: '--ink',
  colorDanger: '--danger',
  // Only there when a class uses it; Stripe's own radius is the fallback.
  borderRadius: '--radius-field',
} as const;

/**
 * How the card fields look. Stripe draws them inside its own frame, where our
 * CSS variables do not exist, so the current values of the tokens are read and
 * handed over: light or dark follows the page, and no colour is written twice.
 * Browser only.
 */
export function stripeAppearance(root: HTMLElement): Appearance {
  const styles = getComputedStyle(root);
  const token = (name: string) => styles.getPropertyValue(name).trim();
  const variables = Object.fromEntries(
    Object.entries(TOKENS)
      .map(([option, name]) => [option, token(name)] as const)
      // An empty value would make Stripe ignore the whole object.
      .filter(([, value]) => value !== ''),
  );
  return {
    theme: 'flat',
    variables: {
      ...variables,
      fontFamily: styles.fontFamily,
    },
  };
}
