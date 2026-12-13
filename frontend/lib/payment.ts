import type { Schemas } from './api/types.ts';
import { formatMoney } from './format-money.ts';

/** What the payment page can pay: a flight booking or a hotel reservation. */
export type PaymentKind = 'flight' | 'hotel';

/** The `[type]` of `/payments/[type]/[id]`, or `null` for anything else. */
export function paymentKind(value: string): PaymentKind | null {
  return value === 'flight' || value === 'hotel' ? value : null;
}

/** The page of a booking that is held and waits for its payment (PAY-01). */
export function paymentPageHref(kind: PaymentKind, bookingId: string): string {
  return `/payments/${kind}/${encodeURIComponent(bookingId)}`;
}

/** The route that reads the booking, to see whether the webhook confirmed it. */
export function bookingApiPath(kind: PaymentKind, bookingId: string): string {
  const collection = kind === 'flight' ? 'flight-bookings' : 'hotel-bookings';
  return `/${collection}/${encodeURIComponent(bookingId)}`;
}

/** The route of the policies of a booking (PAY-02). */
export function policiesApiPath(kind: PaymentKind, bookingId: string): string {
  return `/bookings/${kind}/${encodeURIComponent(bookingId)}/policies`;
}

/** Where a visitor starts again when the hold has ended. */
export function searchHref(kind: PaymentKind): string {
  return kind === 'flight' ? '/flights' : '/hotels';
}

/** The text of the acceptance checkbox (PAY-02): the airline's or the hotel's. */
export function acceptanceLabel(kind: PaymentKind): string {
  return kind === 'flight'
    ? 'I accept the cancellation and baggage policies'
    : 'I accept the cancellation policy and the check-in and check-out times';
}

/** The seconds until the end of the hold, rounded up, never below 0. */
export function holdSecondsLeft(holdExpiresAt: string, nowMs: number): number {
  const end = Date.parse(holdExpiresAt);
  // A moment that cannot be read is treated as an ended hold, so no one pays
  // against a hold nobody can measure. The API decides in any case.
  if (Number.isNaN(end)) return 0;
  return Math.max(0, Math.ceil((end - nowMs) / 1000));
}

/**
 * Whether the hold of a booking is over at `nowMs` (PAY-01). A booking without
 * a hold end has none to wait for: it is over as well.
 */
export function holdIsOver(
  holdExpiresAt: string | null,
  nowMs: number = Date.now(),
): boolean {
  return holdExpiresAt === null || holdSecondsLeft(holdExpiresAt, nowMs) === 0;
}

/** 522 seconds become "8:42". */
export function formatCountdown(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * Whether Stripe already has the money, or is taking it (`processing`: a
 * method that settles later). The card must not be asked for again.
 */
export function isPaidIntent(status: string): boolean {
  return status === 'succeeded' || status === 'processing';
}

/** The text of the pay button: "Pay $214.25", from the API's own amount. */
export function payLabel(amount: number, currency: string): string {
  return `Pay ${formatMoney(amount, currency)}`;
}

// The API has no error codes, so its messages are compared as it sends them.
/** ALREADY_PAID_MESSAGE in backend/src/payments/payments.constants.ts */
const ALREADY_PAID = 'This booking is already paid';
/** PAYMENT_FAILED_MESSAGE in backend/src/payments/payments.constants.ts */
const LAST_ATTEMPT_FAILED = 'The last payment attempt failed.';
/** POLICIES_NOT_ACCEPTED_MESSAGE in backend/src/payments/payments.constants.ts */
const POLICIES_NOT_ACCEPTED = "Accept the provider's policies before paying";
/** The messages that mean the hold is over (payments.constants.ts). */
const HOLD_OVER = [
  'The hold has expired.',
  'The payment was cancelled because the hold ended.',
  'This booking is not waiting for payment',
];

/** Why the API refused to start or accept a payment, in the terms of the page. */
export type PaymentBlocker = 'paid' | 'ended' | 'failed' | 'policies';

/**
 * Tells which of the 409 answers of `POST /payments` and of
 * `POST /bookings/.../accept-policies` a refusal is, or `null` for any other
 * error. The page reacts to each one differently: it waits for the webhook, it
 * shows that the hold has ended, it retries, or it asks for the acceptance.
 */
export function paymentBlocker(
  status: number,
  message: string,
): PaymentBlocker | null {
  if (status !== 409) return null;
  if (message.startsWith(ALREADY_PAID)) return 'paid';
  if (message.startsWith(LAST_ATTEMPT_FAILED)) return 'failed';
  if (message.startsWith(POLICIES_NOT_ACCEPTED)) return 'policies';
  if (HOLD_OVER.some((text) => message.startsWith(text))) return 'ended';
  return null;
}

/**
 * Whether the page has nothing left to wait for (PAY-01): the webhook
 * confirmed the booking and it has its reference, or the booking reached
 * another final state. The page then reloads and shows what is true.
 */
export function bookingSettled(booking: {
  status: Schemas['FlightBookingStatus'];
  reference?: string | null;
}): boolean {
  if (booking.status === 'pending_payment') return false;
  return booking.status !== 'confirmed' || Boolean(booking.reference);
}

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 30_000;

/**
 * Asks `check` every 2 seconds, for about 30 seconds, until it says `true`.
 * The booking is confirmed by the webhook of Stripe, some moments after the
 * card was accepted, so the page waits for it (PAY-01). `false` means that it
 * is still not settled, or that `signal` stopped the wait.
 */
export async function waitUntil(
  check: () => Promise<boolean>,
  {
    intervalMs = POLL_INTERVAL_MS,
    timeoutMs = POLL_TIMEOUT_MS,
    signal,
    sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
    now = Date.now,
  }: {
    intervalMs?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
  } = {},
): Promise<boolean> {
  const deadline = now() + timeoutMs;
  for (;;) {
    if (signal?.aborted) return false;
    if (await check()) return !signal?.aborted;
    if (now() + intervalMs > deadline) return false;
    await sleep(intervalMs);
  }
}

/** The baggage rule of one flight (PAY-02), as lines a traveller reads. */
export function baggageLines(
  baggage: Schemas['FlightBaggagePolicyDto'],
): string[] {
  const { freeBags, maxBagKg, extraBagPrice, maxExtraBags, currency } = baggage;
  const bags = (count: number) => `${count} ${count === 1 ? 'bag' : 'bags'}`;
  const weight = maxBagKg === null ? '' : `, up to ${maxBagKg} kg each`;

  const lines: string[] = [];
  if (freeBags === null) {
    lines.push('The free baggage of this booking was not recorded.');
  } else if (freeBags === 0) {
    lines.push('No free checked bags.');
  } else {
    lines.push(`${bags(freeBags)} checked free per passenger${weight}.`);
  }

  if (extraBagPrice === null || maxExtraBags === 0) {
    lines.push('This airline sells no extra bags.');
  } else {
    lines.push(
      `Extra bags: ${formatMoney(extraBagPrice, currency)} each, up to ${bags(maxExtraBags)} per passenger.`,
    );
  }
  return lines;
}

/** Just what `memory` needs of `sessionStorage`, so a test can pass its own. */
export interface PaymentMemory {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function memoryKey(kind: PaymentKind, bookingId: string): string {
  return `payment:${kind}:${bookingId}`;
}

/**
 * Keeps the id of a payment for this tab. After a failed card the API refuses
 * `POST /payments` and does not name the payment, but the retry needs its id,
 * so a reload would end the booking. The id is no secret and is not a login.
 */
export function rememberPayment(
  memory: PaymentMemory,
  kind: PaymentKind,
  bookingId: string,
  paymentId: string,
): void {
  try {
    memory.setItem(memoryKey(kind, bookingId), paymentId);
  } catch {
    // Storage is full or blocked: the page works, only a reload cannot retry.
  }
}

/** The payment this tab started for the booking, or `null`. */
export function recallPayment(
  memory: PaymentMemory,
  kind: PaymentKind,
  bookingId: string,
): string | null {
  try {
    return memory.getItem(memoryKey(kind, bookingId));
  } catch {
    return null;
  }
}
