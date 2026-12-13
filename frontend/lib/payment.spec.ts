import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  acceptanceLabel,
  baggageLines,
  bookingApiPath,
  bookingSettled,
  formatCountdown,
  holdIsOver,
  isPaidIntent,
  holdSecondsLeft,
  paymentBlocker,
  paymentKind,
  paymentPageHref,
  payLabel,
  policiesApiPath,
  recallPayment,
  rememberPayment,
  searchHref,
  waitUntil,
} from './payment.ts';

test('only flight and hotel are payment types', () => {
  assert.equal(paymentKind('flight'), 'flight');
  assert.equal(paymentKind('hotel'), 'hotel');
  assert.equal(paymentKind('flight_change'), null);
  assert.equal(paymentKind('Flight'), null);
  assert.equal(paymentKind(''), null);
});

test('the addresses and routes of a booking', () => {
  assert.equal(paymentPageHref('hotel', 'b 1'), '/payments/hotel/b%201');
  assert.equal(bookingApiPath('flight', 'b1'), '/flight-bookings/b1');
  assert.equal(bookingApiPath('hotel', 'b1'), '/hotel-bookings/b1');
  assert.equal(policiesApiPath('hotel', 'b1'), '/bookings/hotel/b1/policies');
  assert.equal(searchHref('flight'), '/flights');
  assert.equal(searchHref('hotel'), '/hotels');
});

test('the checkbox names the policies of the provider', () => {
  assert.match(acceptanceLabel('flight'), /cancellation and baggage policies/);
  assert.match(
    acceptanceLabel('hotel'),
    /cancellation policy and the check-in and check-out times/,
  );
});

test('the hold counts down to 0 and stays there', () => {
  const end = '2026-12-13T10:10:00.000Z';
  const at = (time: string) => holdSecondsLeft(end, Date.parse(time));
  assert.equal(at('2026-12-13T10:00:00.000Z'), 600);
  // A part of a second still counts as a second.
  assert.equal(at('2026-12-13T10:09:59.001Z'), 1);
  assert.equal(at('2026-12-13T10:10:00.000Z'), 0);
  assert.equal(at('2026-12-13T10:11:00.000Z'), 0);
  assert.equal(holdSecondsLeft('not a date', 0), 0);
});

test('a hold is over at its end, and a booking without one has none', () => {
  const end = '2026-12-13T10:10:00.000Z';
  assert.equal(holdIsOver(end, Date.parse('2026-12-13T10:09:59.000Z')), false);
  assert.equal(holdIsOver(end, Date.parse('2026-12-13T10:10:00.000Z')), true);
  assert.equal(holdIsOver(null, 0), true);
});

test('the countdown reads minutes and seconds', () => {
  assert.equal(formatCountdown(522), '8:42');
  assert.equal(formatCountdown(600), '10:00');
  assert.equal(formatCountdown(59), '0:59');
  assert.equal(formatCountdown(5), '0:05');
  assert.equal(formatCountdown(0), '0:00');
  assert.equal(formatCountdown(-3), '0:00');
});

test('a PaymentIntent that Stripe already took is not asked for again', () => {
  assert.equal(isPaidIntent('succeeded'), true);
  assert.equal(isPaidIntent('processing'), true);
  for (const status of [
    'requires_payment_method',
    'requires_action',
    'requires_confirmation',
    'canceled',
  ]) {
    assert.equal(isPaidIntent(status), false, status);
  }
});

test('the pay button shows the amount of the API', () => {
  assert.equal(payLabel(21425, 'USD'), 'Pay $214.25');
});

test('each 409 of the payment routes is told apart', () => {
  const blocker = (message: string, status = 409) =>
    paymentBlocker(status, message);
  assert.equal(blocker('This booking is already paid'), 'paid');
  assert.equal(
    blocker(
      'The last payment attempt failed. Retry the payment instead of starting a new one',
    ),
    'failed',
  );
  assert.equal(
    blocker("Accept the provider's policies before paying"),
    'policies',
  );
  for (const message of [
    'The hold has expired. Start the booking again',
    'The payment was cancelled because the hold ended. Start the booking again',
    'This booking is not waiting for payment',
  ]) {
    assert.equal(blocker(message), 'ended', message);
  }
});

test('other errors are not a blocker', () => {
  assert.equal(paymentBlocker(409, 'Something else'), null);
  // The same text with another status is not one of these answers.
  assert.equal(paymentBlocker(400, 'This booking is already paid'), null);
  assert.equal(
    paymentBlocker(502, 'The payment service is unavailable. Try again'),
    null,
  );
});

test('a booking is settled once the webhook confirmed it with a reference', () => {
  assert.equal(bookingSettled({ status: 'pending_payment' }), false);
  assert.equal(bookingSettled({ status: 'confirmed' }), false);
  assert.equal(bookingSettled({ status: 'confirmed', reference: null }), false);
  assert.equal(
    bookingSettled({ status: 'confirmed', reference: 'FL-1' }),
    true,
  );
});

test('a booking that ended is settled too: the page shows what happened', () => {
  assert.equal(bookingSettled({ status: 'expired' }), true);
  assert.equal(bookingSettled({ status: 'cancelled' }), true);
  assert.equal(bookingSettled({ status: 'completed' }), true);
});

/** A clock and a sleep that move together, so a test does not wait. */
function fakeTime() {
  let time = 0;
  return {
    now: () => time,
    sleep: (ms: number) => {
      time += ms;
      return Promise.resolve();
    },
  };
}

test('waiting stops as soon as the booking is settled', async () => {
  const { now, sleep } = fakeTime();
  let calls = 0;
  const settled = await waitUntil(() => Promise.resolve(++calls === 3), {
    now,
    sleep,
  });
  assert.equal(settled, true);
  assert.equal(calls, 3);
  assert.equal(now(), 4000);
});

test('waiting gives up after about 30 seconds', async () => {
  const { now, sleep } = fakeTime();
  let calls = 0;
  const settled = await waitUntil(() => Promise.resolve(++calls < 0), {
    now,
    sleep,
  });
  assert.equal(settled, false);
  // Every 2 seconds from 0 to 30: 16 questions, and no more.
  assert.equal(calls, 16);
  assert.equal(now(), 30_000);
});

test('waiting stops when the page is left', async () => {
  const { now, sleep } = fakeTime();
  const leaving = new AbortController();
  let calls = 0;
  const settled = await waitUntil(
    () => {
      calls += 1;
      leaving.abort();
      return Promise.resolve(true);
    },
    { now, sleep, signal: leaving.signal },
  );
  // The answer arrived after the page was left: nobody is there to use it.
  assert.equal(settled, false);
  assert.equal(calls, 1);
});

test('the baggage rule is told in words', () => {
  const base = {
    freeBags: 1,
    maxBagKg: 23,
    extraBagPrice: 4500,
    maxExtraBags: 2,
    currency: 'USD',
  };
  assert.deepEqual(baggageLines(base), [
    '1 bag checked free per passenger, up to 23 kg each.',
    'Extra bags: $45.00 each, up to 2 bags per passenger.',
  ]);
  assert.deepEqual(baggageLines({ ...base, freeBags: 2, maxExtraBags: 1 }), [
    '2 bags checked free per passenger, up to 23 kg each.',
    'Extra bags: $45.00 each, up to 1 bag per passenger.',
  ]);
});

test('the baggage rule says when there is no free or extra bag', () => {
  assert.deepEqual(
    baggageLines({
      freeBags: 0,
      maxBagKg: null,
      extraBagPrice: null,
      maxExtraBags: 0,
      currency: 'USD',
    }),
    ['No free checked bags.', 'This airline sells no extra bags.'],
  );
  // An airline with a price but a limit of 0 sells nothing either.
  assert.deepEqual(
    baggageLines({
      freeBags: 1,
      maxBagKg: null,
      extraBagPrice: 4500,
      maxExtraBags: 0,
      currency: 'USD',
    }),
    ['1 bag checked free per passenger.', 'This airline sells no extra bags.'],
  );
});

test('an old booking without a recorded baggage rule says so', () => {
  const [free] = baggageLines({
    freeBags: null,
    maxBagKg: null,
    extraBagPrice: null,
    maxExtraBags: 0,
    currency: 'USD',
  });
  assert.equal(free, 'The free baggage of this booking was not recorded.');
});

test('the payment of a booking is remembered by its kind and id', () => {
  const store = new Map<string, string>();
  const memory = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  assert.equal(recallPayment(memory, 'flight', 'b1'), null);
  rememberPayment(memory, 'flight', 'b1', 'p1');
  assert.equal(recallPayment(memory, 'flight', 'b1'), 'p1');
  assert.equal(recallPayment(memory, 'hotel', 'b1'), null);
  assert.equal(recallPayment(memory, 'flight', 'b2'), null);
});

test('blocked storage does not break the page', () => {
  const blocked = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
  };
  assert.doesNotThrow(() => rememberPayment(blocked, 'flight', 'b1', 'p1'));
  assert.equal(recallPayment(blocked, 'flight', 'b1'), null);
});
