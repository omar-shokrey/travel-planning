import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  asSentence,
  bagErrors,
  bagRule,
  bookingBlocker,
  describeCounts,
  emptyPassenger,
  flightPaymentHref,
  toHoldBody,
  weightHint,
} from './flight-booking.ts';

const CABINS = [
  {
    id: 'c1',
    cabin: 'economy' as const,
    price: 25000,
    currency: 'USD',
    seatsRemaining: 10,
    freeBags: 1,
    maxBagKg: 23,
  },
];

test('extra bags only when the airline sells them', () => {
  const flight = {
    extraBagPrice: 4000,
    extraBagCurrency: 'USD',
    maxExtraBags: 3,
    cabins: CABINS,
  };
  assert.deepEqual(bagRule(flight, 'economy'), {
    maxBags: 3,
    maxBagKg: 23,
    price: 4000,
    currency: 'USD',
  });
  assert.equal(bagRule({ ...flight, extraBagPrice: null }, 'economy'), null);
  assert.equal(bagRule({ ...flight, maxExtraBags: 0 }, 'economy'), null);
  assert.equal(bagRule(flight, 'business'), null, 'no such cabin');
});

test('the weight limit grows with the bags', () => {
  const rule = { maxBags: 3, maxBagKg: 23, price: 4000, currency: 'USD' };
  assert.equal(weightHint(2, rule), 'Up to 46 kg in all (23 kg a bag).');
});

test('the body carries what was typed and nothing the API decides', () => {
  const sara = {
    ...emptyPassenger(1),
    fullName: '  Sara Ahmed ',
    dateOfBirth: '1990-05-01',
    passportNumber: ' A1234567 ',
    bags: '2',
    weightKg: '40',
  };
  const omar = {
    ...emptyPassenger(2),
    fullName: 'Omar Ahmed',
    dateOfBirth: '2025-06-01',
    passportNumber: 'B7654321',
    // Bags of 0 are no bags, whatever the weight says.
    weightKg: '10',
  };
  const body = toHoldBody({ flightId: 'f1', cabin: 'economy' }, [sara, omar]);
  assert.deepEqual(body, {
    flightId: 'f1',
    cabin: 'economy',
    passengers: [
      {
        fullName: 'Sara Ahmed',
        dateOfBirth: '1990-05-01',
        passportNumber: 'A1234567',
        extraBags: { bags: 2, weightKg: 40 },
      },
      {
        fullName: 'Omar Ahmed',
        dateOfBirth: '2025-06-01',
        passportNumber: 'B7654321',
      },
    ],
  });
  for (const field of ['type', 'fare', 'price', 'status', 'seats'])
    assert.equal(JSON.stringify(body).includes(`"${field}"`), false, field);
});

test('a round trip sends the return flight, its cabin and its bags', () => {
  const sara = {
    ...emptyPassenger(1),
    fullName: 'Sara Ahmed',
    dateOfBirth: '1990-05-01',
    passportNumber: 'A1234567',
    returnBags: '1',
    returnWeightKg: '20',
  };
  const body = toHoldBody(
    {
      flightId: 'f1',
      cabin: 'economy',
      returnFlightId: 'f2',
      returnCabin: 'business',
    },
    [sara],
  );
  assert.equal(body.returnFlightId, 'f2');
  assert.equal(body.returnCabin, 'business');
  assert.deepEqual(body.passengers[0].returnExtraBags, {
    bags: 1,
    weightKg: 20,
  });
  assert.equal(body.passengers[0].extraBags, undefined);
});

test('return bags are never sent on a one-way booking', () => {
  const body = toHoldBody({ flightId: 'f1', cabin: 'economy' }, [
    { ...emptyPassenger(1), returnBags: '2', returnWeightKg: '30' },
  ]);
  assert.equal(body.passengers[0].returnExtraBags, undefined);
  assert.equal(body.returnFlightId, undefined);
});

test('chosen bags need a weight, by the field names of the API', () => {
  const passengers = [
    { ...emptyPassenger(1), bags: '1' },
    { ...emptyPassenger(2), bags: '1', weightKg: '20', returnBags: '2' },
    emptyPassenger(3),
  ];
  assert.deepEqual(bagErrors(passengers, true), {
    'passengers.0.extraBags.weightKg':
      'Enter the total weight of the extra bags.',
    'passengers.1.returnExtraBags.weightKg':
      'Enter the total weight of the extra bags.',
  });
  assert.deepEqual(bagErrors(passengers, false), {
    'passengers.0.extraBags.weightKg':
      'Enter the total weight of the extra bags.',
  });
});

test('the passenger counts in words', () => {
  assert.equal(
    describeCounts({ adults: 2, children: 0, infants: 1 }),
    '2 adults, 1 infant',
  );
  assert.equal(
    describeCounts({ adults: 1, children: 3, infants: 0 }),
    '1 adult, 3 children',
  );
});

test('the payment page of a held booking', () => {
  assert.equal(flightPaymentHref('b1'), '/payments/flight/b1');
});

test('too few seats, on the outbound or the return flight', () => {
  for (const message of [
    'Not enough seats left in this cabin',
    'Return flight: Not enough seats left in this cabin',
  ])
    assert.deepEqual(bookingBlocker(409, message), { kind: 'seats', message });
});

test('any other 409 is not about the seats', () => {
  for (const message of [
    'This flight can no longer be booked',
    'Return flight: This flight can no longer be booked',
    'The flight changed while booking. Try again.',
  ])
    assert.deepEqual(bookingBlocker(409, message), { kind: 'other', message });
});

test('only the unverified email offers the link again', () => {
  const unverified = 'Verify your email address before booking';
  assert.deepEqual(bookingBlocker(403, unverified), {
    kind: 'verify',
    message: unverified,
  });
  const suspended = 'Your account is suspended';
  assert.deepEqual(bookingBlocker(403, suspended), {
    kind: 'other',
    message: suspended,
  });
});

test('other statuses do not block the booking', () => {
  assert.equal(bookingBlocker(400, 'Validation failed'), null);
});

test('a message of the API ends in one full stop', () => {
  assert.equal(
    asSentence('This flight can no longer be booked'),
    'This flight can no longer be booked.',
  );
  assert.equal(
    asSentence('The flight changed while booking. Try again.'),
    'The flight changed while booking. Try again.',
  );
});
